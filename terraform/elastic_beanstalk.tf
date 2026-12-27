data "aws_ecr_repository" "backend" {
  name = var.ecr_repository_name
}

data "aws_elastic_beanstalk_solution_stack" "docker" {
  most_recent = true
  name_regex  = "^64bit Amazon Linux 2023 v.* running Docker$"
}

resource "aws_s3_bucket" "eb_bundles" {
  bucket = "${var.project_name}-eb-bundles-${var.aws_account_id}-${var.aws_region}"

  tags = {
    Name        = "${var.project_name}-eb-bundles"
    Environment = var.environment
  }
}

resource "aws_s3_bucket_ownership_controls" "eb_bundles" {
  bucket = aws_s3_bucket.eb_bundles.id

  rule {
    object_ownership = "BucketOwnerEnforced"
  }
}

resource "aws_s3_bucket_public_access_block" "eb_bundles" {
  bucket = aws_s3_bucket.eb_bundles.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_server_side_encryption_configuration" "eb_bundles" {
  bucket = aws_s3_bucket.eb_bundles.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

resource "aws_s3_object" "eb_bundle" {
  bucket = aws_s3_bucket.eb_bundles.id
  key    = "bundles/${var.project_name}-${var.eb_app_version_label}.zip"
  source = var.eb_bundle_zip_path
  etag   = filemd5(var.eb_bundle_zip_path)
}

resource "aws_elastic_beanstalk_application" "main" {
  name        = var.project_name
  description = "DevOps Learning Platform unified React frontend and Node.js backend"

  tags = {
    Name        = var.project_name
    Environment = var.environment
  }
}

resource "aws_elastic_beanstalk_application_version" "v2" {
  name        = var.eb_app_version_label
  application = aws_elastic_beanstalk_application.main.name
  description = "Elastic Beanstalk Docker bundle ${var.eb_app_version_label} referencing ECR ${var.ecr_repository_name}"
  bucket      = aws_s3_bucket.eb_bundles.id
  key         = aws_s3_object.eb_bundle.key

  depends_on = [
    aws_s3_object.eb_bundle,
    aws_s3_bucket_ownership_controls.eb_bundles,
    aws_s3_bucket_public_access_block.eb_bundles,
    aws_s3_bucket_server_side_encryption_configuration.eb_bundles,
  ]
}

resource "aws_elastic_beanstalk_environment" "main" {
  name                = "${var.project_name}-prod"
  application         = aws_elastic_beanstalk_application.main.name
  solution_stack_name = data.aws_elastic_beanstalk_solution_stack.docker.name
  version_label       = aws_elastic_beanstalk_application_version.v2.name
  tier                = "WebServer"

  depends_on = [
    aws_elastic_beanstalk_application_version.v2,
    aws_iam_role_policy_attachment.eb_service_bundles_read,
    aws_iam_role_policy_attachment.eb_ec2_bundles_read,
  ]

  # Load-balanced single-instance environment in public subnets (no NAT Gateway)
  setting {
    namespace = "aws:elasticbeanstalk:environment"
    name      = "EnvironmentType"
    value     = "LoadBalanced"
  }

  setting {
    namespace = "aws:elasticbeanstalk:environment"
    name      = "LoadBalancerType"
    value     = "application"
  }

  setting {
    namespace = "aws:elasticbeanstalk:environment"
    name      = "ServiceRole"
    value     = aws_iam_role.eb_service.arn
  }

  setting {
    namespace = "aws:ec2:vpc"
    name      = "VPCId"
    value     = aws_vpc.main.id
  }

  setting {
    namespace = "aws:ec2:vpc"
    name      = "Subnets"
    value     = join(",", aws_subnet.public[*].id)
  }

  setting {
    namespace = "aws:ec2:vpc"
    name      = "ELBSubnets"
    value     = join(",", aws_subnet.public[*].id)
  }

  setting {
    namespace = "aws:ec2:vpc"
    name      = "AssociatePublicIpAddress"
    value     = "true"
  }

  setting {
    namespace = "aws:ec2:vpc"
    name      = "ELBScheme"
    value     = "public"
  }

  setting {
    namespace = "aws:autoscaling:launchconfiguration"
    name      = "IamInstanceProfile"
    value     = aws_iam_instance_profile.eb_ec2.name
  }

  setting {
    namespace = "aws:autoscaling:launchconfiguration"
    name      = "InstanceType"
    value     = var.eb_instance_type
  }

  setting {
    namespace = "aws:autoscaling:launchconfiguration"
    name      = "SecurityGroups"
    value     = aws_security_group.eb_ec2.id
  }

  setting {
    namespace = "aws:autoscaling:launchconfiguration"
    name      = "RootVolumeType"
    value     = "gp3"
  }

  setting {
    namespace = "aws:autoscaling:launchconfiguration"
    name      = "RootVolumeSize"
    value     = "20"
  }

  setting {
    namespace = "aws:autoscaling:launchconfiguration"
    name      = "DisableIMDSv1"
    value     = "true"
  }

  setting {
    namespace = "aws:autoscaling:asg"
    name      = "MinSize"
    value     = tostring(var.eb_min_instances)
  }

  setting {
    namespace = "aws:autoscaling:asg"
    name      = "MaxSize"
    value     = tostring(var.eb_max_instances)
  }

  setting {
    namespace = "aws:elbv2:loadbalancer"
    name      = "SecurityGroups"
    value     = aws_security_group.eb_alb.id
  }

  setting {
    namespace = "aws:elbv2:listener:80"
    name      = "ListenerEnabled"
    value     = "true"
  }

  setting {
    namespace = "aws:elbv2:listener:80"
    name      = "Protocol"
    value     = "HTTP"
  }

  # EB natively accepts one primary certificate under SSLCertificateArns.
  # Additional SNI certificates (learnops.co.in / www.learnops.co.in) are attached below
  # via aws_lb_listener_certificate once DNS-validated.
  setting {
    namespace = "aws:elbv2:listener:443"
    name      = "ListenerEnabled"
    value     = "true"
  }

  setting {
    namespace = "aws:elbv2:listener:443"
    name      = "Protocol"
    value     = "HTTPS"
  }

  setting {
    namespace = "aws:elbv2:listener:443"
    name      = "SSLCertificateArns"
    value     = aws_acm_certificate.backend.arn
  }

  setting {
    namespace = "aws:elbv2:listener:443"
    name      = "SSLPolicy"
    value     = "ELBSecurityPolicy-TLS13-1-2-2021-06"
  }

  setting {
    namespace = "aws:elasticbeanstalk:environment:process:default"
    name      = "Port"
    value     = "80"
  }

  setting {
    namespace = "aws:elasticbeanstalk:environment:process:default"
    name      = "Protocol"
    value     = "HTTP"
  }

  setting {
    namespace = "aws:elasticbeanstalk:environment:process:default"
    name      = "HealthCheckPath"
    value     = "/api/health/ready"
  }

  setting {
    namespace = "aws:elasticbeanstalk:environment:process:default"
    name      = "MatcherHTTPCode"
    value     = "200"
  }

  setting {
    namespace = "aws:elasticbeanstalk:environment:process:default"
    name      = "HealthCheckInterval"
    value     = "30"
  }

  setting {
    namespace = "aws:elasticbeanstalk:environment:process:default"
    name      = "HealthCheckTimeout"
    value     = "10"
  }

  setting {
    namespace = "aws:elasticbeanstalk:environment:process:default"
    name      = "HealthyThresholdCount"
    value     = "2"
  }

  setting {
    namespace = "aws:elasticbeanstalk:environment:process:default"
    name      = "UnhealthyThresholdCount"
    value     = "3"
  }

  setting {
    namespace = "aws:elasticbeanstalk:environment:process:default"
    name      = "StickinessEnabled"
    value     = "true"
  }

  setting {
    namespace = "aws:elasticbeanstalk:environment:process:default"
    name      = "StickinessLBCookieDuration"
    value     = "86400"
  }

  setting {
    namespace = "aws:elasticbeanstalk:healthreporting:system"
    name      = "SystemType"
    value     = "enhanced"
  }

  setting {
    namespace = "aws:elasticbeanstalk:cloudwatch:logs"
    name      = "StreamLogs"
    value     = "true"
  }

  setting {
    namespace = "aws:elasticbeanstalk:cloudwatch:logs"
    name      = "DeleteOnTerminate"
    value     = "false"
  }

  setting {
    namespace = "aws:elasticbeanstalk:cloudwatch:logs"
    name      = "RetentionInDays"
    value     = "14"
  }

  setting {
    namespace = "aws:elasticbeanstalk:cloudwatch:logs:health"
    name      = "HealthStreamingEnabled"
    value     = "true"
  }

  setting {
    namespace = "aws:elasticbeanstalk:cloudwatch:logs:health"
    name      = "DeleteOnTerminate"
    value     = "false"
  }

  setting {
    namespace = "aws:elasticbeanstalk:cloudwatch:logs:health"
    name      = "RetentionInDays"
    value     = "14"
  }

  # Non-sensitive configuration only; secrets are loaded at runtime from AWS Secrets Manager
  setting {
    namespace = "aws:elasticbeanstalk:application:environment"
    name      = "NODE_ENV"
    value     = var.environment
  }

  setting {
    namespace = "aws:elasticbeanstalk:application:environment"
    name      = "PORT"
    value     = tostring(var.container_port)
  }

  setting {
    namespace = "aws:elasticbeanstalk:application:environment"
    name      = "AWS_REGION"
    value     = var.aws_region
  }

  setting {
    namespace = "aws:elasticbeanstalk:application:environment"
    name      = "AWS_SECRET_ID"
    value     = aws_secretsmanager_secret.backend.name
  }

  tags = {
    Name        = "${var.project_name}-eb-env"
    Environment = var.environment
  }
}

# Attach secondary ACM certificate (learnops.co.in + www.learnops.co.in) via ALB SNI
# after GoDaddy DNS validation transitions aws_acm_certificate.frontend to ISSUED.
data "aws_lb" "eb" {
  count = var.attach_frontend_certificate ? 1 : 0

  tags = {
    "elasticbeanstalk:environment-name" = aws_elastic_beanstalk_environment.main.name
  }

  depends_on = [aws_elastic_beanstalk_environment.main]
}

data "aws_lb_listener" "eb_https" {
  count             = var.attach_frontend_certificate ? 1 : 0
  load_balancer_arn = data.aws_lb.eb[0].arn
  port              = 443
}

resource "aws_lb_listener_certificate" "frontend" {
  count           = var.attach_frontend_certificate ? 1 : 0
  listener_arn    = data.aws_lb_listener.eb_https[0].arn
  certificate_arn = aws_acm_certificate.frontend.arn
}
