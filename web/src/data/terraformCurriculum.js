/**
 * DevOps Learning Platform — Terraform (Infrastructure as Code) Curriculum
 * Single Source of Truth based on provided final curriculum.
 * Exact content, objectives, commands, tables, and HCL examples preserved.
 */

export const terraformCurriculum = [
  {
    id: "terraform-01",
    order: 1,
    number: "01",
    title: "01. Introduction to Infrastructure as Code and Terraform",
    shortTitle: "Introduction to IaC & Terraform",
    summary:
      "Understand Infrastructure as Code (IaC), why infrastructure automation matters, what Terraform is, how its declarative workflow operates, and how it compares to manual management.",
    estimatedMinutes: 18,
    objectives: [
      "Understand Infrastructure as Code (IaC).",
      "Learn why infrastructure automation is important.",
      "Understand what Terraform is and how it works.",
      "Compare manual infrastructure management with IaC.",
      "Understand Terraform's declarative approach.",
    ],
    sections: [
      {
        number: 1,
        title: "1. What Is Infrastructure as Code?",
        blocks: [
          {
            type: "paragraph",
            text: "Traditionally, infrastructure is created manually through cloud provider dashboards.",
          },
          {
            type: "paragraph",
            text: "For example, when creating an AWS EC2 instance, an administrator manually selects the instance type, operating system, network configuration and security settings.",
          },
          {
            type: "paragraph",
            text: "This process becomes difficult when managing multiple environments or hundreds of resources.",
          },
          {
            type: "paragraph",
            text: "Infrastructure as Code (IaC) solves this problem by allowing infrastructure to be defined and managed using configuration files.",
          },
          {
            type: "paragraph",
            text: "Instead of manually creating resources, you write code describing the infrastructure you need.",
          },
          {
            type: "paragraph",
            text: "Benefits include:",
          },
          {
            type: "list",
            items: [
              "**Automation:** Create infrastructure without repetitive manual steps.",
              "**Consistency:** Use the same configuration across environments.",
              "**Version Control:** Track infrastructure changes using Git.",
              "**Reusability:** Reuse configurations across projects.",
              "**Scalability:** Manage large infrastructure environments efficiently.",
            ],
          },
        ],
      },
      {
        number: 2,
        title: "2. What Is Terraform?",
        blocks: [
          {
            type: "paragraph",
            text: "Terraform is an Infrastructure as Code tool developed by HashiCorp.",
          },
          {
            type: "paragraph",
            text: "It allows developers and DevOps engineers to provision and manage infrastructure using configuration files written in HashiCorp Configuration Language (HCL).",
          },
          {
            type: "paragraph",
            text: "Terraform supports multiple providers, including:",
          },
          {
            type: "list",
            items: [
              "AWS",
              "Microsoft Azure",
              "Google Cloud Platform",
              "Kubernetes",
              "GitHub",
            ],
          },
          {
            type: "paragraph",
            text: "For example, Terraform can create an AWS EC2 instance using a configuration file instead of manually creating it through the AWS Console.",
          },
        ],
      },
      {
        number: 3,
        title: "3. How Terraform Works",
        blocks: [
          {
            type: "paragraph",
            text: "Terraform follows a declarative approach.",
          },
          {
            type: "paragraph",
            text: "You describe the desired infrastructure, and Terraform determines what actions are required to reach that state.",
          },
          {
            type: "paragraph",
            text: "The basic workflow is:",
          },
          {
            type: "orderedList",
            items: [
              "Write configuration files.",
              "Initialize the Terraform project.",
              "Generate an execution plan.",
              "Apply the configuration.",
              "Terraform creates or updates infrastructure.",
            ],
          },
          {
            type: "paragraph",
            text: "Example:",
          },
          {
            type: "code",
            language: "hcl",
            code: `resource "aws_s3_bucket" "example" {
  bucket = "my-terraform-demo-bucket"
}`,
          },
          {
            type: "paragraph",
            text: "This configuration describes an AWS S3 bucket that Terraform should manage.",
          },
        ],
      },
      {
        number: 4,
        title: "4. Declarative vs Imperative Approach",
        blocks: [
          {
            type: "table",
            headers: ["Declarative", "Imperative"],
            rows: [
              ["Describes the desired state", "Describes the steps to execute"],
              ["Tool determines required actions", "User defines execution steps"],
              ["Focuses on the final result", "Focuses on the process"],
              ["Example: Terraform", "Example: Shell scripts"],
            ],
          },
          {
            type: "paragraph",
            text: "Terraform primarily uses a declarative approach.",
          },
        ],
      },
      {
        number: 5,
        title: "5. Terraform vs Manual Infrastructure Management",
        blocks: [
          {
            type: "table",
            headers: ["Manual Management", "Terraform"],
            rows: [
              ["Resources created through dashboards", "Resources created through code"],
              ["Repetitive configuration", "Reusable configuration"],
              ["Difficult to track changes", "Changes can be tracked using Git"],
              ["Manual environment replication", "Consistent environment provisioning"],
            ],
          },
        ],
      },
    ],
  },
  {
    id: "terraform-02",
    order: 2,
    number: "02",
    title: "02. Terraform Installation, Providers and Workflow",
    shortTitle: "Installation, Providers & Workflow",
    summary:
      "Install Terraform, understand how providers work, configure AWS credentials safely, and master the core init, fmt, validate, plan, apply, and destroy workflow.",
    estimatedMinutes: 20,
    objectives: [
      "Install Terraform.",
      "Understand Terraform providers.",
      "Configure Terraform to work with AWS.",
      "Learn the basic Terraform workflow.",
      "Understand important Terraform CLI commands.",
    ],
    sections: [
      {
        number: 1,
        title: "1. Installing Terraform",
        blocks: [
          {
            type: "paragraph",
            text: "Terraform can be installed on Windows, macOS and Linux.",
          },
          {
            type: "paragraph",
            text: "After installation, verify the installation:",
          },
          {
            type: "code",
            language: "bash",
            code: `terraform version`,
          },
          {
            type: "paragraph",
            text: "This displays the installed Terraform version.",
          },
        ],
      },
      {
        number: 2,
        title: "2. Understanding Terraform Providers",
        blocks: [
          {
            type: "paragraph",
            text: "A provider is a plugin that allows Terraform to interact with an external platform or service.",
          },
          {
            type: "paragraph",
            text: "For example:",
          },
          {
            type: "list",
            items: [
              "AWS provider manages AWS resources.",
              "Azure provider manages Azure resources.",
              "Kubernetes provider manages Kubernetes resources.",
            ],
          },
          {
            type: "paragraph",
            text: "Example AWS provider configuration:",
          },
          {
            type: "code",
            language: "hcl",
            code: `terraform {
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

provider "aws" {
  region = "ap-south-1"
}`,
          },
          {
            type: "paragraph",
            text: "This configuration tells Terraform to use the AWS provider and work in the Mumbai region.",
          },
        ],
      },
      {
        number: 3,
        title: "3. Configuring AWS Credentials",
        blocks: [
          {
            type: "paragraph",
            text: "Terraform needs permission to communicate with AWS.",
          },
          {
            type: "paragraph",
            text: "Configure AWS credentials using the AWS CLI:",
          },
          {
            type: "code",
            language: "bash",
            code: `aws configure`,
          },
          {
            type: "paragraph",
            text: "Provide:",
          },
          {
            type: "list",
            items: [
              "AWS Access Key ID.",
              "AWS Secret Access Key.",
              "Default region.",
              "Output format.",
            ],
          },
          {
            type: "paragraph",
            text: "Verify the configured identity:",
          },
          {
            type: "code",
            language: "bash",
            code: `aws sts get-caller-identity`,
          },
          {
            type: "paragraph",
            text: "Avoid hardcoding AWS access keys inside Terraform configuration files.",
          },
        ],
      },
      {
        number: 4,
        title: "4. Understanding the Terraform Workflow",
        blocks: [
          {
            type: "paragraph",
            text: "Terraform uses a standard workflow to manage infrastructure.",
          },
          {
            type: "paragraph",
            text: "**Step 1: Initialize**",
          },
          {
            type: "code",
            language: "bash",
            code: `terraform init`,
          },
          {
            type: "paragraph",
            text: "Downloads the required providers and initializes the working directory.",
          },
          {
            type: "paragraph",
            text: "**Step 2: Format**",
          },
          {
            type: "code",
            language: "bash",
            code: `terraform fmt`,
          },
          {
            type: "paragraph",
            text: "Formats Terraform configuration files.",
          },
          {
            type: "paragraph",
            text: "**Step 3: Validate**",
          },
          {
            type: "code",
            language: "bash",
            code: `terraform validate`,
          },
          {
            type: "paragraph",
            text: "Checks whether the configuration is syntactically valid and internally consistent.",
          },
          {
            type: "paragraph",
            text: "**Step 4: Plan**",
          },
          {
            type: "code",
            language: "bash",
            code: `terraform plan`,
          },
          {
            type: "paragraph",
            text: "Shows the changes Terraform intends to make.",
          },
          {
            type: "paragraph",
            text: "**Step 5: Apply**",
          },
          {
            type: "code",
            language: "bash",
            code: `terraform apply`,
          },
          {
            type: "paragraph",
            text: "Applies the planned infrastructure changes after confirmation.",
          },
          {
            type: "paragraph",
            text: "**Step 6: Destroy**",
          },
          {
            type: "code",
            language: "bash",
            code: `terraform destroy`,
          },
          {
            type: "paragraph",
            text: "Destroys the infrastructure managed by the Terraform configuration after confirmation.",
          },
        ],
      },
      {
        number: 5,
        title: "5. Understanding the Terraform Project Structure",
        blocks: [
          {
            type: "paragraph",
            text: "A basic Terraform project can contain:",
          },
          {
            type: "code",
            language: "text",
            code: `terraform-project/
│
├── main.tf
├── provider.tf
├── variables.tf
├── outputs.tf
├── terraform.tfvars
└── .gitignore`,
          },
          {
            type: "paragraph",
            text: "These files organize resources, providers, variables and outputs.",
          },
          {
            type: "paragraph",
            text: "Terraform automatically loads configuration files ending in `.tf` from the working directory.",
          },
        ],
      },
    ],
  },
  {
    id: "terraform-03",
    order: 3,
    number: "03",
    title: "03. Terraform Configuration and Core Resources",
    shortTitle: "Configuration & Core Resources",
    summary:
      "Learn HashiCorp Configuration Language (HCL) syntax, resource blocks, read-only data sources, implicit and explicit dependencies, and state inspection commands.",
    estimatedMinutes: 20,
    objectives: [
      "Understand HashiCorp Configuration Language (HCL).",
      "Learn the structure of Terraform configuration files.",
      "Understand resources and data sources.",
      "Learn resource dependencies and references.",
      "Create basic cloud resources using Terraform.",
    ],
    sections: [
      {
        number: 1,
        title: "1. What Is HCL?",
        blocks: [
          {
            type: "paragraph",
            text: "HashiCorp Configuration Language (HCL) is the configuration language used by Terraform.",
          },
          {
            type: "paragraph",
            text: "It is designed to be readable and allows developers to describe infrastructure using blocks, arguments and expressions.",
          },
          {
            type: "paragraph",
            text: "Example:",
          },
          {
            type: "code",
            language: "hcl",
            code: `resource "aws_s3_bucket" "example" {
  bucket = "my-terraform-demo-bucket"
}`,
          },
          {
            type: "paragraph",
            text: "The configuration contains:",
          },
          {
            type: "list",
            items: [
              "`resource`: Defines an infrastructure resource.",
              "`aws_s3_bucket`: Specifies the resource type.",
              "`example`: Local resource name.",
              "`bucket`: Configuration argument.",
            ],
          },
        ],
      },
      {
        number: 2,
        title: "2. Understanding Terraform Resources",
        blocks: [
          {
            type: "paragraph",
            text: "Resources represent infrastructure objects that Terraform manages.",
          },
          {
            type: "paragraph",
            text: "Examples include:",
          },
          {
            type: "list",
            items: [
              "EC2 instances.",
              "S3 buckets.",
              "VPCs.",
              "Security groups.",
              "IAM roles.",
            ],
          },
          {
            type: "paragraph",
            text: "Example EC2 resource:",
          },
          {
            type: "code",
            language: "hcl",
            code: `resource "aws_instance" "web" {
  ami           = "ami-xxxxxxxx"
  instance_type = "t3.micro"

  tags = {
    Name = "Terraform-Web-Server"
  }
}`,
          },
          {
            type: "paragraph",
            text: "The AMI ID must be valid for the selected AWS region.",
          },
        ],
      },
      {
        number: 3,
        title: "3. Understanding Data Sources",
        blocks: [
          {
            type: "paragraph",
            text: "A data source allows Terraform to retrieve information about infrastructure that already exists.",
          },
          {
            type: "paragraph",
            text: "Unlike resources, data sources do not create or manage the lifecycle of the objects they read.",
          },
          {
            type: "paragraph",
            text: "Example:",
          },
          {
            type: "code",
            language: "hcl",
            code: `data "aws_caller_identity" "current" {}

output "account_id" {
  value = data.aws_caller_identity.current.account_id
}`,
          },
          {
            type: "paragraph",
            text: "This retrieves the AWS account ID associated with the configured credentials.",
          },
        ],
      },
      {
        number: 4,
        title: "4. Resource Dependencies",
        blocks: [
          {
            type: "paragraph",
            text: "Terraform automatically identifies dependencies when one resource references another.",
          },
          {
            type: "paragraph",
            text: "Example:",
          },
          {
            type: "code",
            language: "hcl",
            code: `resource "aws_security_group" "web" {
  name = "terraform-web-sg"
}

resource "aws_instance" "web" {
  ami           = "ami-xxxxxxxx"
  instance_type = "t3.micro"

  vpc_security_group_ids = [
    aws_security_group.web.id
  ]
}`,
          },
          {
            type: "paragraph",
            text: "Terraform understands that the security group must exist before the EC2 instance can use it.",
          },
          {
            type: "paragraph",
            text: "Explicit dependencies can also be declared using `depends_on` when required.",
          },
        ],
      },
      {
        number: 5,
        title: "5. Inspecting Resources",
        blocks: [
          {
            type: "paragraph",
            text: "List resources tracked in Terraform state:",
          },
          {
            type: "code",
            language: "bash",
            code: `terraform state list`,
          },
          {
            type: "paragraph",
            text: "Inspect a particular resource:",
          },
          {
            type: "code",
            language: "bash",
            code: `terraform state show aws_s3_bucket.example`,
          },
          {
            type: "paragraph",
            text: "Display the current Terraform-managed values:",
          },
          {
            type: "code",
            language: "bash",
            code: `terraform show`,
          },
        ],
      },
    ],
  },
  {
    id: "terraform-04",
    order: 4,
    number: "04",
    title: "04. Variables, Outputs and Expressions",
    shortTitle: "Variables, Outputs & Expressions",
    summary:
      "Parameterize Terraform configurations with input variables, tfvars files, output values, local values, and conditional expressions.",
    estimatedMinutes: 22,
    objectives: [
      "Understand Terraform input variables.",
      "Learn how to define and use output values.",
      "Understand local values.",
      "Learn variable types and default values.",
      "Create reusable and flexible configurations.",
    ],
    sections: [
      {
        number: 1,
        title: "1. What Are Terraform Variables?",
        blocks: [
          {
            type: "paragraph",
            text: "Variables allow Terraform configurations to accept different values without modifying the main configuration.",
          },
          {
            type: "paragraph",
            text: "For example, instead of hardcoding an AWS region, we can define it as a variable.",
          },
          {
            type: "code",
            language: "hcl",
            code: `variable "aws_region" {
  description = "AWS deployment region"
  type        = string
  default     = "ap-south-1"
}`,
          },
          {
            type: "paragraph",
            text: "Use the variable:",
          },
          {
            type: "code",
            language: "hcl",
            code: `provider "aws" {
  region = var.aws_region
}`,
          },
        ],
      },
      {
        number: 2,
        title: "2. Types of Terraform Variables",
        blocks: [
          {
            type: "paragraph",
            text: "Terraform supports several variable types:",
          },
          {
            type: "table",
            headers: ["Type", "Description", "Example"],
            rows: [
              ["string", "Text value", "\"production\""],
              ["number", "Numeric value", "3"],
              ["bool", "True or false", "true"],
              ["list", "Ordered collection", "[\"dev\", \"prod\"]"],
              ["map", "Key-value collection", "{env = \"dev\"}"],
              ["object", "Structured collection", "Object with named attributes"],
            ],
          },
          {
            type: "paragraph",
            text: "Example:",
          },
          {
            type: "code",
            language: "hcl",
            code: `variable "instance_count" {
  type    = number
  default = 2
}`,
          },
        ],
      },
      {
        number: 3,
        title: "3. Using terraform.tfvars",
        blocks: [
          {
            type: "paragraph",
            text: "Variable values can be stored in a `terraform.tfvars` file.",
          },
          {
            type: "paragraph",
            text: "Example:",
          },
          {
            type: "code",
            language: "hcl",
            code: `aws_region     = "ap-south-1"
instance_count = 2`,
          },
          {
            type: "paragraph",
            text: "Terraform automatically loads the standard `terraform.tfvars` file.",
          },
        ],
      },
      {
        number: 4,
        title: "4. What Are Output Values?",
        blocks: [
          {
            type: "paragraph",
            text: "Outputs display useful information after Terraform creates infrastructure.",
          },
          {
            type: "paragraph",
            text: "For example, an EC2 instance's public IP address can be displayed as an output.",
          },
          {
            type: "code",
            language: "hcl",
            code: `output "instance_public_ip" {
  description = "Public IP address of the EC2 instance"
  value       = aws_instance.web.public_ip
}`,
          },
          {
            type: "paragraph",
            text: "Display outputs:",
          },
          {
            type: "code",
            language: "bash",
            code: `terraform output`,
          },
          {
            type: "paragraph",
            text: "Display a specific output:",
          },
          {
            type: "code",
            language: "bash",
            code: `terraform output instance_public_ip`,
          },
        ],
      },
      {
        number: 5,
        title: "5. What Are Local Values?",
        blocks: [
          {
            type: "paragraph",
            text: "Local values allow you to assign reusable expressions to named values inside a configuration.",
          },
          {
            type: "paragraph",
            text: "Example:",
          },
          {
            type: "code",
            language: "hcl",
            code: `locals {
  project_name = "devops-platform"
  environment  = "development"

  common_tags = {
    Project     = local.project_name
    Environment = local.environment
  }
}`,
          },
          {
            type: "paragraph",
            text: "Use local values:",
          },
          {
            type: "code",
            language: "hcl",
            code: `resource "aws_s3_bucket" "example" {
  bucket = "my-terraform-demo-bucket"

  tags = local.common_tags
}`,
          },
        ],
      },
      {
        number: 6,
        title: "6. Conditional Expressions",
        blocks: [
          {
            type: "paragraph",
            text: "Terraform supports conditional expressions.",
          },
          {
            type: "paragraph",
            text: "Example:",
          },
          {
            type: "code",
            language: "hcl",
            code: `variable "environment" {
  type    = string
  default = "development"
}

locals {
  instance_type = var.environment == "production" ? "t3.small" : "t3.micro"
}`,
          },
          {
            type: "paragraph",
            text: "The expression selects an instance type based on the environment.",
          },
        ],
      },
    ],
  },
  {
    id: "terraform-05",
    order: 5,
    number: "05",
    title: "05. Terraform State Management and Remote Backends",
    shortTitle: "State Management & Remote Backends",
    summary:
      "Understand how terraform.tfstate tracks infrastructure, compare local vs remote state with locking, inspect state, detect drift, and import existing resources.",
    estimatedMinutes: 22,
    objectives: [
      "Understand Terraform state files.",
      "Learn why state management is important.",
      "Understand local and remote state.",
      "Learn state inspection commands.",
      "Understand infrastructure drift and resource import.",
    ],
    sections: [
      {
        number: 1,
        title: "1. What Is Terraform State?",
        blocks: [
          {
            type: "paragraph",
            text: "Terraform state is a record of the infrastructure Terraform manages.",
          },
          {
            type: "paragraph",
            text: "By default, Terraform stores this information in a file named:",
          },
          {
            type: "code",
            language: "text",
            code: `terraform.tfstate`,
          },
          {
            type: "paragraph",
            text: "State helps Terraform understand:",
          },
          {
            type: "list",
            items: [
              "Which resources it manages.",
              "Resource identifiers.",
              "Relationships between resources.",
              "Current known infrastructure values.",
            ],
          },
          {
            type: "paragraph",
            text: "When Terraform runs a plan, it compares the configuration, state and available infrastructure information to determine the required changes.",
          },
        ],
      },
      {
        number: 2,
        title: "2. Why Is Terraform State Important?",
        blocks: [
          {
            type: "paragraph",
            text: "Suppose Terraform creates three EC2 instances.",
          },
          {
            type: "paragraph",
            text: "The state file helps Terraform identify those instances and manage their lifecycle during future updates.",
          },
          {
            type: "paragraph",
            text: "Without reliable state management, infrastructure changes can become difficult to track and manage.",
          },
        ],
      },
      {
        number: 3,
        title: "3. Common State Commands",
        blocks: [
          {
            type: "paragraph",
            text: "List resources:",
          },
          {
            type: "code",
            language: "bash",
            code: `terraform state list`,
          },
          {
            type: "paragraph",
            text: "Inspect a resource:",
          },
          {
            type: "code",
            language: "bash",
            code: `terraform state show aws_s3_bucket.example`,
          },
          {
            type: "paragraph",
            text: "Display state information:",
          },
          {
            type: "code",
            language: "bash",
            code: `terraform show`,
          },
          {
            type: "paragraph",
            text: "Refresh the state and show the proposed changes:",
          },
          {
            type: "code",
            language: "bash",
            code: `terraform plan -refresh-only`,
          },
        ],
      },
      {
        number: 4,
        title: "4. Local vs Remote State",
        blocks: [
          {
            type: "paragraph",
            text: "**Local State**",
          },
          {
            type: "list",
            items: [
              "Stored on the local machine.",
              "Suitable for individual experiments.",
              "Difficult to share safely across teams.",
            ],
          },
          {
            type: "paragraph",
            text: "**Remote State**",
          },
          {
            type: "list",
            items: [
              "Stored in a shared remote backend.",
              "Allows team members to work with shared infrastructure state.",
              "Can support state locking.",
              "Better suited for collaborative environments.",
            ],
          },
          {
            type: "paragraph",
            text: "Terraform supports remote backends such as Amazon S3.",
          },
        ],
      },
      {
        number: 5,
        title: "5. Remote State and State Locking",
        blocks: [
          {
            type: "paragraph",
            text: "When multiple team members manage the same infrastructure, simultaneous state modifications can cause problems.",
          },
          {
            type: "paragraph",
            text: "State locking helps prevent conflicting operations when supported by the backend.",
          },
          {
            type: "paragraph",
            text: "For AWS environments, an S3 backend can be configured to store Terraform state centrally.",
          },
          {
            type: "paragraph",
            text: "Remote state should be protected using appropriate access permissions, encryption and backup practices.",
          },
        ],
      },
      {
        number: 6,
        title: "6. Understanding Infrastructure Drift",
        blocks: [
          {
            type: "paragraph",
            text: "Infrastructure drift happens when the actual infrastructure changes outside Terraform.",
          },
          {
            type: "paragraph",
            text: "For example, an administrator manually changes an EC2 instance configuration through the AWS Console.",
          },
          {
            type: "paragraph",
            text: "Terraform can detect differences between the configuration, recorded state and actual infrastructure during planning.",
          },
        ],
      },
      {
        number: 7,
        title: "7. Importing Existing Infrastructure",
        blocks: [
          {
            type: "paragraph",
            text: "Terraform can import an existing resource so it can be managed through Terraform.",
          },
          {
            type: "paragraph",
            text: "Example:",
          },
          {
            type: "code",
            language: "bash",
            code: `terraform import aws_s3_bucket.example my-existing-bucket`,
          },
          {
            type: "paragraph",
            text: "Import associates the existing resource with a Terraform resource address and state.",
          },
          {
            type: "paragraph",
            text: "The corresponding resource configuration must also be written and reviewed to manage the resource correctly.",
          },
        ],
      },
    ],
  },
  {
    id: "terraform-06",
    order: 6,
    number: "06",
    title: "06. Terraform Modules, Workspaces and Best Practices",
    shortTitle: "Modules, Workspaces & Best Practices",
    summary:
      "Build reusable root and child Terraform modules, isolate state with workspaces, configure resource lifecycle rules, and follow production IaC best practices.",
    estimatedMinutes: 24,
    objectives: [
      "Understand Terraform modules.",
      "Learn how to create reusable infrastructure configurations.",
      "Understand module inputs and outputs.",
      "Learn Terraform workspaces.",
      "Understand lifecycle rules and infrastructure best practices.",
    ],
    sections: [
      {
        number: 1,
        title: "1. What Are Terraform Modules?",
        blocks: [
          {
            type: "paragraph",
            text: "A Terraform module is a collection of Terraform configuration files grouped together.",
          },
          {
            type: "paragraph",
            text: "Modules help organize and reuse infrastructure code.",
          },
          {
            type: "paragraph",
            text: "For example, instead of repeatedly writing the same VPC configuration for different applications, you can create a reusable VPC module.",
          },
        ],
      },
      {
        number: 2,
        title: "2. Root and Child Modules",
        blocks: [
          {
            type: "paragraph",
            text: "**Root Module**",
          },
          {
            type: "paragraph",
            text: "The main Terraform configuration directory where Terraform commands are executed.",
          },
          {
            type: "paragraph",
            text: "**Child Module**",
          },
          {
            type: "paragraph",
            text: "A reusable module called by another module.",
          },
          {
            type: "paragraph",
            text: "Example project structure:",
          },
          {
            type: "code",
            language: "text",
            code: `terraform-project/
│
├── main.tf
├── variables.tf
├── outputs.tf
│
└── modules/
    └── s3/
        ├── main.tf
        ├── variables.tf
        └── outputs.tf`,
          },
        ],
      },
      {
        number: 3,
        title: "3. Creating a Module",
        blocks: [
          {
            type: "paragraph",
            text: "Inside `modules/s3/main.tf`:",
          },
          {
            type: "code",
            language: "hcl",
            code: `resource "aws_s3_bucket" "this" {
  bucket = var.bucket_name
}`,
          },
          {
            type: "paragraph",
            text: "Inside `modules/s3/variables.tf`:",
          },
          {
            type: "code",
            language: "hcl",
            code: `variable "bucket_name" {
  type = string
}`,
          },
          {
            type: "paragraph",
            text: "Inside `modules/s3/outputs.tf`:",
          },
          {
            type: "code",
            language: "hcl",
            code: `output "bucket_id" {
  value = aws_s3_bucket.this.id
}`,
          },
          {
            type: "paragraph",
            text: "Call the module from the root configuration:",
          },
          {
            type: "code",
            language: "hcl",
            code: `module "storage" {
  source      = "./modules/s3"
  bucket_name = "my-terraform-demo-bucket"
}`,
          },
        ],
      },
      {
        number: 4,
        title: "4. What Are Terraform Workspaces?",
        blocks: [
          {
            type: "paragraph",
            text: "Workspaces allow Terraform to maintain separate state instances for the same configuration.",
          },
          {
            type: "paragraph",
            text: "They can be useful for managing separate environments or isolated deployments.",
          },
          {
            type: "paragraph",
            text: "Common commands:",
          },
          {
            type: "paragraph",
            text: "Create a workspace:",
          },
          {
            type: "code",
            language: "bash",
            code: `terraform workspace new development`,
          },
          {
            type: "paragraph",
            text: "List workspaces:",
          },
          {
            type: "code",
            language: "bash",
            code: `terraform workspace list`,
          },
          {
            type: "paragraph",
            text: "Select a workspace:",
          },
          {
            type: "code",
            language: "bash",
            code: `terraform workspace select development`,
          },
          {
            type: "paragraph",
            text: "Display the current workspace:",
          },
          {
            type: "code",
            language: "bash",
            code: `terraform workspace show`,
          },
          {
            type: "paragraph",
            text: "Workspaces provide separate state, but they do not automatically provide complete environment isolation. Separate configurations or backends may be more suitable for complex production environments.",
          },
        ],
      },
      {
        number: 5,
        title: "5. Lifecycle Rules",
        blocks: [
          {
            type: "paragraph",
            text: "Terraform lifecycle rules control how resources are managed.",
          },
          {
            type: "paragraph",
            text: "Example:",
          },
          {
            type: "code",
            language: "hcl",
            code: `resource "aws_s3_bucket" "example" {
  bucket = "my-terraform-demo-bucket"

  lifecycle {
    prevent_destroy = true
  }
}`,
          },
          {
            type: "paragraph",
            text: "Important lifecycle arguments include:",
          },
          {
            type: "list",
            items: [
              "`create_before_destroy`: Creates a replacement before destroying the existing resource when supported.",
              "`prevent_destroy`: Prevents Terraform from destroying the resource while the rule remains in configuration.",
              "`ignore_changes`: Ignores specified attribute changes during planning.",
            ],
          },
        ],
      },
      {
        number: 6,
        title: "6. Terraform Best Practices",
        blocks: [
          {
            type: "list",
            items: [
              "Use reusable modules.",
              "Keep configuration files organized.",
              "Use variables instead of hardcoded values.",
              "Store infrastructure code in Git.",
              "Review `terraform plan` before applying changes.",
              "Protect state files because they may contain sensitive information.",
              "Never commit credentials or sensitive `.tfvars` files.",
              "Use remote state for team environments.",
              "Pin provider versions appropriately.",
              "Follow the principle of least privilege for cloud permissions.",
            ],
          },
        ],
      },
    ],
  },
  {
    id: "terraform-07",
    order: 7,
    number: "07",
    title: "07. Real-World Terraform Project and Deployment",
    shortTitle: "Real-World Project & Deployment",
    summary:
      "Apply Terraform end-to-end by configuring the AWS provider, defining variables and outputs, provisioning an S3 bucket, verifying state, and cleaning up resources.",
    estimatedMinutes: 25,
    objectives: [
      "Apply Terraform concepts in a practical project.",
      "Configure the AWS provider.",
      "Create an AWS S3 bucket using Terraform.",
      "Use variables and outputs.",
      "Understand the complete Terraform deployment workflow.",
      "Safely manage and destroy infrastructure.",
    ],
    sections: [
      {
        number: 1,
        title: "1. Project Overview",
        blocks: [
          {
            type: "paragraph",
            text: "In this practical project, we will use Terraform to provision an AWS S3 bucket.",
          },
          {
            type: "paragraph",
            text: "Instead of creating the bucket manually through the AWS Console, we will define the infrastructure using Terraform configuration files.",
          },
          {
            type: "paragraph",
            text: "The project will demonstrate:",
          },
          {
            type: "list",
            items: [
              "Provider configuration.",
              "Input variables.",
              "Resource creation.",
              "Output values.",
              "Terraform initialization.",
              "Execution planning.",
              "Infrastructure deployment.",
              "Infrastructure cleanup.",
            ],
          },
        ],
      },
      {
        number: 2,
        title: "2. Prerequisites",
        blocks: [
          {
            type: "paragraph",
            text: "Before starting, ensure that you have:",
          },
          {
            type: "list",
            items: [
              "Terraform installed.",
              "AWS CLI installed.",
              "An AWS account.",
              "AWS credentials configured.",
              "Appropriate IAM permissions to create and manage S3 buckets.",
            ],
          },
        ],
      },
      {
        number: 3,
        title: "3. Create the Project Directory",
        blocks: [
          {
            type: "code",
            language: "bash",
            code: `mkdir terraform-s3-project
cd terraform-s3-project`,
          },
        ],
      },
      {
        number: 4,
        title: "4. Configure the AWS Provider",
        blocks: [
          {
            type: "paragraph",
            text: "Create `provider.tf`.",
          },
          {
            type: "code",
            language: "hcl",
            code: `terraform {
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

provider "aws" {
  region = var.aws_region
}`,
          },
        ],
      },
      {
        number: 5,
        title: "5. Create Variables",
        blocks: [
          {
            type: "paragraph",
            text: "Create `variables.tf`.",
          },
          {
            type: "code",
            language: "hcl",
            code: `variable "aws_region" {
  description = "AWS region for deployment"
  type        = string
  default     = "ap-south-1"
}

variable "bucket_name" {
  description = "Globally unique S3 bucket name"
  type        = string
}`,
          },
          {
            type: "paragraph",
            text: "Create `terraform.tfvars`.",
          },
          {
            type: "code",
            language: "hcl",
            code: `bucket_name = "my-unique-terraform-demo-bucket"`,
          },
          {
            type: "paragraph",
            text: "Replace the example bucket name with a globally unique name.",
          },
        ],
      },
      {
        number: 6,
        title: "6. Create the S3 Bucket",
        blocks: [
          {
            type: "paragraph",
            text: "Create `main.tf`.",
          },
          {
            type: "code",
            language: "hcl",
            code: `resource "aws_s3_bucket" "demo" {
  bucket = var.bucket_name

  tags = {
    Name        = "Terraform Demo Bucket"
    Environment = "Learning"
    ManagedBy   = "Terraform"
  }
}`,
          },
          {
            type: "paragraph",
            text: "This configuration defines an S3 bucket managed by Terraform.",
          },
        ],
      },
      {
        number: 7,
        title: "7. Configure Output Values",
        blocks: [
          {
            type: "paragraph",
            text: "Create `outputs.tf`.",
          },
          {
            type: "code",
            language: "hcl",
            code: `output "s3_bucket_name" {
  description = "Created S3 bucket name"
  value       = aws_s3_bucket.demo.bucket
}

output "s3_bucket_arn" {
  description = "Created S3 bucket ARN"
  value       = aws_s3_bucket.demo.arn
}`,
          },
        ],
      },
      {
        number: 8,
        title: "8. Initialize Terraform",
        blocks: [
          {
            type: "code",
            language: "bash",
            code: `terraform init`,
          },
          {
            type: "paragraph",
            text: "Terraform downloads the required AWS provider and initializes the project.",
          },
        ],
      },
      {
        number: 9,
        title: "9. Validate Configuration",
        blocks: [
          {
            type: "code",
            language: "bash",
            code: `terraform fmt
terraform validate`,
          },
          {
            type: "paragraph",
            text: "This formats and validates the configuration.",
          },
        ],
      },
      {
        number: 10,
        title: "10. Review the Execution Plan",
        blocks: [
          {
            type: "code",
            language: "bash",
            code: `terraform plan`,
          },
          {
            type: "paragraph",
            text: "Terraform displays the changes it intends to make.",
          },
          {
            type: "paragraph",
            text: "Review the plan before proceeding.",
          },
        ],
      },
      {
        number: 11,
        title: "11. Deploy Infrastructure",
        blocks: [
          {
            type: "code",
            language: "bash",
            code: `terraform apply`,
          },
          {
            type: "paragraph",
            text: "Review the proposed changes and confirm when prompted.",
          },
          {
            type: "paragraph",
            text: "Terraform creates the S3 bucket.",
          },
        ],
      },
      {
        number: 12,
        title: "12. Verify the Deployment",
        blocks: [
          {
            type: "paragraph",
            text: "Display Terraform outputs:",
          },
          {
            type: "code",
            language: "bash",
            code: `terraform output`,
          },
          {
            type: "paragraph",
            text: "You can also verify the bucket using the AWS CLI:",
          },
          {
            type: "code",
            language: "bash",
            code: `aws s3 ls`,
          },
        ],
      },
      {
        number: 13,
        title: "13. Understand the Terraform State",
        blocks: [
          {
            type: "paragraph",
            text: "Check the managed resources:",
          },
          {
            type: "code",
            language: "bash",
            code: `terraform state list`,
          },
          {
            type: "paragraph",
            text: "Inspect the S3 bucket:",
          },
          {
            type: "code",
            language: "bash",
            code: `terraform state show aws_s3_bucket.demo`,
          },
        ],
      },
      {
        number: 14,
        title: "14. Destroy Infrastructure",
        blocks: [
          {
            type: "paragraph",
            text: "When the practical exercise is complete, remove the resources created by Terraform:",
          },
          {
            type: "code",
            language: "bash",
            code: `terraform destroy`,
          },
          {
            type: "paragraph",
            text: "Review the proposed destruction and confirm when prompted.",
          },
          {
            type: "paragraph",
            text: "**Important:** Never run `terraform destroy` against shared or production infrastructure without understanding its impact. This exercise should use a dedicated learning bucket.",
          },
        ],
      },
    ],
  },
];
