output "elastic_beanstalk_environment_name" {
  description = "Name of the Elastic Beanstalk environment"
  value       = aws_elastic_beanstalk_environment.main.name
}

output "elastic_beanstalk_cname" {
  description = "Elastic Beanstalk CNAME target for GoDaddy DNS (api / www / apex forwarding)"
  value       = aws_elastic_beanstalk_environment.main.cname
}

output "elastic_beanstalk_solution_stack" {
  description = "Resolved Amazon Linux 2023 Docker solution stack used by Elastic Beanstalk"
  value       = aws_elastic_beanstalk_environment.main.solution_stack_name
}

output "elastic_beanstalk_bundles_bucket" {
  description = "Private encrypted S3 bucket storing Elastic Beanstalk deployment bundles"
  value       = aws_s3_bucket.eb_bundles.id
}

output "elastic_beanstalk_version_label" {
  description = "Deployed Elastic Beanstalk application version label"
  value       = aws_elastic_beanstalk_application_version.v2.name
}

output "ecr_repository_url" {
  description = "Existing Amazon ECR repository URL for container image pushes"
  value       = data.aws_ecr_repository.backend.repository_url
}

output "secrets_manager_secret_arn" {
  description = "Existing AWS Secrets Manager ARN read by the EC2 instance profile"
  value       = aws_secretsmanager_secret.backend.arn
}

output "backend_acm_certificate_arn" {
  description = "Primary ACM certificate ARN attached to Elastic Beanstalk ALB HTTPS listener"
  value       = aws_acm_certificate.backend.arn
}

output "frontend_acm_certificate_arn" {
  description = "Frontend ACM certificate ARN for learnops.co.in and www.learnops.co.in (attach via attach_frontend_certificate=true after DNS validation)"
  value       = aws_acm_certificate.frontend.arn
}
