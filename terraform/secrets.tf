resource "aws_secretsmanager_secret" "backend" {
  name        = "devops-learning-platform/production/backend"
  description = "Production backend environment variables for DevOps Learning Platform"

  recovery_window_in_days = 7
}
