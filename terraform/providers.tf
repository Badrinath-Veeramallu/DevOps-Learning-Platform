terraform {
  required_version = ">= 1.5.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

# Main provider — Mumbai (backend and other AWS resources)
provider "aws" {
  region = var.aws_region
}

# CloudFront certificates must be created in us-east-1
provider "aws" {
  alias  = "us_east_1"
  region = "us-east-1"
}
