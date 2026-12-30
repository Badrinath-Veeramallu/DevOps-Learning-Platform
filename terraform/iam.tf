resource "aws_iam_role" "eb_service" {
  name = "${var.project_name}-eb-service-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Principal = {
        Service = "elasticbeanstalk.amazonaws.com"
      }
      Action = "sts:AssumeRole"
    }]
  })
}

resource "aws_iam_role_policy_attachment" "eb_enhanced_health" {
  role       = aws_iam_role.eb_service.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSElasticBeanstalkEnhancedHealth"
}

resource "aws_iam_role_policy_attachment" "eb_managed_updates" {
  role       = aws_iam_role.eb_service.name
  policy_arn = "arn:aws:iam::aws:policy/AWSElasticBeanstalkManagedUpdatesCustomerRolePolicy"
}

resource "aws_iam_role" "eb_ec2" {
  name = "${var.project_name}-eb-ec2-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Principal = {
        Service = "ec2.amazonaws.com"
      }
      Action = "sts:AssumeRole"
    }]
  })
}

resource "aws_iam_role_policy_attachment" "eb_web_tier" {
  role       = aws_iam_role.eb_ec2.name
  policy_arn = "arn:aws:iam::aws:policy/AWSElasticBeanstalkWebTier"
}

resource "aws_iam_role_policy_attachment" "eb_ecr_readonly" {
  role       = aws_iam_role.eb_ec2.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonEC2ContainerRegistryReadOnly"
}

resource "aws_iam_role_policy_attachment" "eb_cloudwatch_agent" {
  role       = aws_iam_role.eb_ec2.name
  policy_arn = "arn:aws:iam::aws:policy/CloudWatchAgentServerPolicy"
}

resource "aws_iam_policy" "secrets_access" {
  name = "${var.project_name}-secrets-access"

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Action = [
        "secretsmanager:GetSecretValue",
        "secretsmanager:DescribeSecret"
      ]
      Resource = aws_secretsmanager_secret.backend.arn
    }]
  })
}

resource "aws_iam_role_policy_attachment" "secrets_access" {
  role       = aws_iam_role.eb_ec2.name
  policy_arn = aws_iam_policy.secrets_access.arn
}

resource "aws_iam_policy" "eb_bundles_read" {
  name        = "${var.project_name}-eb-bundles-read"
  description = "Allow Elastic Beanstalk service and EC2 instances to read deployment bundles from the custom S3 bucket"

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "s3:ListBucket"
        ]
        Resource = aws_s3_bucket.eb_bundles.arn
      },
      {
        Effect = "Allow"
        Action = [
          "s3:GetObject",
          "s3:GetObjectVersion"
        ]
        Resource = "${aws_s3_bucket.eb_bundles.arn}/*"
      }
    ]
  })
}

resource "aws_iam_role_policy_attachment" "eb_service_bundles_read" {
  role       = aws_iam_role.eb_service.name
  policy_arn = aws_iam_policy.eb_bundles_read.arn
}

resource "aws_iam_role_policy_attachment" "eb_ec2_bundles_read" {
  role       = aws_iam_role.eb_ec2.name
  policy_arn = aws_iam_policy.eb_bundles_read.arn
}

resource "aws_iam_instance_profile" "eb_ec2" {
  name = "${var.project_name}-eb-ec2-profile"
  role = aws_iam_role.eb_ec2.name
}
# Private APK download access for LearnOps testers
resource "aws_iam_role_policy" "apk_download" {
  name = "LearnOpsPrivateAPKDownloadAccess"
  role = aws_iam_role.eb_ec2.name

  policy = jsonencode({
    Version = "2012-10-17"

    Statement = [{
      Sid    = "ReadLearnOpsAPKRelease"
      Effect = "Allow"

      Action = [
        "s3:GetObject"
      ]

      Resource = "arn:aws:s3:::learnops-private-apk-releases-190170293161/releases/1.0.0/learnops-1.0.0.apk"
    }]
  })
}
