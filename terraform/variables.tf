variable "aws_region" {
  description = "AWS deployment region (Mumbai only)"
  type        = string
  default     = "ap-south-1"
}

variable "aws_account_id" {
  description = "AWS account ID used for globally unique resource naming"
  type        = string
  default     = "190170293161"
}

variable "project_name" {
  description = "Project name used for AWS resources"
  type        = string
  default     = "devops-learning-platform"
}

variable "environment" {
  description = "Deployment environment"
  type        = string
  default     = "production"
}

variable "container_port" {
  description = "Backend Express + SPA container port"
  type        = number
  default     = 5000
}

variable "ecr_repository_name" {
  description = "Name of the existing Amazon ECR repository"
  type        = string
  default     = "devops-backend"
}

variable "eb_instance_type" {
  description = "EC2 instance type for Elastic Beanstalk Docker host"
  type        = string
  default     = "t3.small"
}

variable "eb_min_instances" {
  description = "Minimum EC2 instance count (initially single-instance)"
  type        = number
  default     = 1
}

variable "eb_max_instances" {
  description = "Maximum EC2 instance count (initially single-instance load-balanced)"
  type        = number
  default     = 1
}

variable "eb_app_version_label" {
  description = "Elastic Beanstalk application version label for the deployed bundle"
  type        = string
  default     = "v3"
}

variable "eb_bundle_zip_path" {
  description = "Local filesystem path to the Elastic Beanstalk deployment ZIP bundle"
  type        = string
  default     = "/tmp/devops-eb-v3.zip"
}

variable "frontend_domain" {
  description = "Primary apex domain for the web application"
  type        = string
  default     = "learnops.co.in"
}

variable "frontend_www_domain" {
  description = "WWW subdomain for the web application"
  type        = string
  default     = "www.learnops.co.in"
}

variable "attach_frontend_certificate" {
  description = "Set true only after aws_acm_certificate.frontend DNS validation succeeds in GoDaddy to attach it via ALB SNI"
  type        = bool
  default     = false
}
