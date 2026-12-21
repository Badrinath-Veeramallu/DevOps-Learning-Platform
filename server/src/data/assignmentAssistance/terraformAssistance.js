module.exports = {
  "terraform-assignment-01": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "Clicking through cloud consoles manually leads to drift and inconsistent environments. How does Infrastructure as Code solve this?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "Terraform uses a declarative configuration language and provider plugins to describe the desired infrastructure state."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Contrast declarative desired-state blocks against imperative step-by-step scripts as you read through the sample S3 configuration."
    },
    "solution": {
      "title": "Complete Solution — Introducing Infrastructure as Code and Terraform",
      "overview": "Completes four foundational IaC conceptual checks and defines a minimal `aws_s3_bucket` resource in `sample_s3.tf`.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Identify Challenges of Manual Infrastructure",
          "commands": [],
          "content": "Error-prone configuration drift, slow provisioning, lack of version control, and difficulty reproducing identical dev/staging/prod environments.",
          "explanation": "Manual click-ops cannot guarantee parity across multiple environments or provide reviewable change history.",
          "expectedOutput": "Knowledge check validated successfully."
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Understand Benefits of Infrastructure as Code",
          "commands": [],
          "content": "Automation, environment consistency, Git version control, module reusability, and scalability across projects.",
          "explanation": "Treating infrastructure as code enables automated, consistent, peer-reviewed deployments.",
          "expectedOutput": "Knowledge check validated successfully."
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Explore Terraform and Supported Providers",
          "commands": [],
          "content": "Terraform uses provider plugins to manage AWS, Azure, Google Cloud, Kubernetes, GitHub, and many other services using one consistent workflow.",
          "explanation": "Provider plugins decouple Terraform core from cloud-specific APIs.",
          "expectedOutput": "Knowledge check validated successfully."
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Compare Declarative vs Imperative Approaches",
          "commands": [],
          "content": "You declare the desired end state in HCL; Terraform compares current state with desired state and determines the create/update/destroy actions automatically.",
          "explanation": "Declarative HCL focuses on *what* infrastructure should exist rather than *how* to script each API call.",
          "expectedOutput": "Knowledge check validated successfully."
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Examine a Sample Terraform S3 Configuration",
          "commands": [],
          "content": "resource \"aws_s3_bucket\" \"nexora_bucket\" {\n  bucket = \"nexora-sample-bucket-001\"\n}",
          "explanation": "Defines an S3 bucket resource using block type `resource`, resource type `aws_s3_bucket`, local name `nexora_bucket`, and required `bucket` argument.",
          "expectedOutput": "Sample HCL S3 bucket configuration validated."
        }
      ],
      "verificationSteps": [
        "All four conceptual checks pass.",
        "`sample_s3.tf` validates successfully with `aws_s3_bucket` and `bucket`."
      ],
      "troubleshooting": [
        "S3 bucket names must be lowercase, globally unique across AWS, and contain no underscores."
      ]
    }
  },
  "terraform-assignment-02": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "Before Terraform can manage AWS resources, it needs the right provider plugin and credentials. How do you prepare a workspace?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "Terraform projects follow a standard workflow: init downloads providers, fmt and validate check syntax, and plan previews changes."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Keep AWS credentials out of .tf files by using environment variables or shared profiles, and always inspect plan output before applying."
    },
    "solution": {
      "title": "Complete Solution — Installing Terraform, Configuring Providers & Workflow",
      "overview": "Sets up Terraform with `hashicorp/aws`, configures credentials safely via AWS CLI, creates the standard file layout, and runs the complete init→fmt→validate→plan→apply→destroy workflow.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Verify Terraform Installation",
          "commands": [
            "terraform --version"
          ],
          "explanation": "Checks the Terraform CLI version installed in the environment.",
          "expectedOutput": "Terraform v1.x.x"
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Configure AWS Provider",
          "commands": [],
          "content": "terraform {\n  required_providers {\n    aws = {\n      source  = \"hashicorp/aws\"\n      version = \"~> 5.0\"\n    }\n  }\n}\n\nprovider \"aws\" {\n  region = \"us-east-1\"\n}",
          "explanation": "Declares the official AWS provider with a pinned minor version constraint and sets the target region without embedding credentials.",
          "expectedOutput": "AWS provider configuration validated."
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Configure AWS Credentials Safely",
          "commands": [
            "aws configure",
            "aws sts get-caller-identity"
          ],
          "explanation": "Stores credentials in the local AWS CLI profile rather than `.tf` files and verifies identity via STS.",
          "expectedOutput": "{ \"Account\": \"123456789012\", \"Arn\": \"arn:aws:iam::123456789012:user/nexora-infra\" }"
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Create Standard Terraform Project Structure",
          "commands": [
            "touch main.tf provider.tf variables.tf outputs.tf terraform.tfvars .gitignore"
          ],
          "explanation": "Separates concerns into standard Terraform convention files plus `.gitignore` to keep state and secrets out of Git.",
          "expectedOutput": "Created file(s): main.tf, provider.tf, variables.tf, outputs.tf, terraform.tfvars, .gitignore"
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Initialize the Terraform Project",
          "commands": [
            "terraform init"
          ],
          "explanation": "Downloads required provider plugins and prepares the local backend state directory.",
          "expectedOutput": "Terraform has been successfully initialized!"
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Format and Validate Configuration",
          "commands": [
            "terraform fmt",
            "terraform validate"
          ],
          "explanation": "Canonicalizes HCL formatting and validates configuration syntax and provider schemas.",
          "expectedOutput": "Success! The configuration is valid."
        },
        {
          "taskId": "task-7",
          "title": "Task 7 — Run Plan, Apply, and Destroy",
          "commands": [
            "terraform plan",
            "terraform apply",
            "terraform destroy"
          ],
          "explanation": "Previews execution actions, applies changes to provision resources, and destroys them cleanly.",
          "expectedOutput": "Plan, apply, and destroy summaries complete cleanly."
        }
      ],
      "verificationSteps": [
        "`provider.tf` passes validation with `hashicorp/aws` and `region`.",
        "Full init → fmt → validate → plan → apply → destroy lifecycle completes."
      ],
      "troubleshooting": [
        "Never put `access_key` or `secret_key` directly inside `provider.tf`.",
        "Run `terraform init` before `validate`, `plan`, or `apply`."
      ]
    }
  },
  "terraform-assignment-03": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "In HCL, every managed infrastructure component is declared as a block with a type and local name. What are its two labels?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "Data sources read existing cloud info, while references between resources create implicit dependencies and depends_on sets explicit order."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Use resource attribute references when one resource needs another's ID, and inspect state after applying to see tracked attributes."
    },
    "solution": {
      "title": "Complete Solution — Working with Terraform Configuration and Core Resources",
      "overview": "Defines S3, caller identity data source, implicit EC2/Security Group dependency, explains `depends_on`, and inspects state via CLI.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Understand HCL Resource Block Anatomy",
          "commands": [],
          "content": "`resource` is the block type, `aws_s3_bucket` is the provider resource type, `app_logs` is the local Terraform name, and `bucket` is a configuration argument.",
          "explanation": "Correct decomposition of HCL resource blocks.",
          "expectedOutput": "Knowledge check validated successfully."
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Define an AWS S3 Bucket Resource",
          "commands": [],
          "content": "resource \"aws_s3_bucket\" \"nexora_assets\" {\n  bucket = \"nexora-assets-bucket-001\"\n}",
          "explanation": "Declares an S3 bucket resource managed by Terraform.",
          "expectedOutput": "s3.tf validated and saved."
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Configure an `aws_caller_identity` Data Source",
          "commands": [],
          "content": "data \"aws_caller_identity\" \"current\" {}",
          "explanation": "Reads current AWS account ID, user ID, and ARN without managing an IAM resource.",
          "expectedOutput": "data.tf validated and saved."
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Configure Implicit Dependencies (EC2 + Security Group)",
          "commands": [],
          "content": "resource \"aws_security_group\" \"web_sg\" {\n  name = \"nexora-web-sg\"\n}\n\nresource \"aws_instance\" \"web\" {\n  ami                    = \"ami-0c55b159cbfafe1f0\"\n  instance_type          = \"t3.micro\"\n  vpc_security_group_ids = [aws_security_group.web_sg.id]\n}",
          "explanation": "Referencing `aws_security_group.web_sg.id` creates an implicit dependency ensuring the Security Group is created before the EC2 instance.",
          "expectedOutput": "Implicit dependency configuration validated."
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Configure Explicit Dependencies (`depends_on`)",
          "commands": [],
          "content": "Only when a resource relies on hidden side effects of another resource that are not expressed through attribute references.",
          "explanation": "Implicit references are preferred; overuse of `depends_on` reduces parallelism and can mask missing attribute links.",
          "expectedOutput": "Knowledge check validated successfully."
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Inspect Managed Resources and State",
          "commands": [
            "terraform state list",
            "terraform state show aws_s3_bucket.nexora_assets",
            "terraform show"
          ],
          "explanation": "Lists all tracked resource addresses, shows detailed state attributes for `nexora_assets`, and prints the full human-readable state.",
          "expectedOutput": "Resource address list and detailed resource attributes."
        }
      ],
      "verificationSteps": [
        "All three HCL editors (`s3.tf`, `data.tf`, `compute.tf`) pass validation.",
        "State inspection commands execute successfully."
      ],
      "troubleshooting": [
        "Local names in `terraform state show` must match `<resource_type>.<local_name>` (`aws_s3_bucket.nexora_assets`)."
      ]
    }
  },
  "terraform-assignment-04": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "Hardcoding regions or instance sizes makes configurations impossible to reuse across environments. How do you parameterize HCL?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "Input variables accept values from .tfvars files, locals compute reusable expressions, and outputs expose values after apply."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Pick the appropriate variable type (string, list, map, or object) and use a conditional expression to switch sizing by environment."
    },
    "solution": {
      "title": "Complete Solution — Managing Variables, Outputs and Expressions",
      "overview": "Parameterizes Nexora's Terraform configuration with typed variables, `.tfvars`, CLI output queries, reusable `locals`, and conditional sizing.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Define Input Variables",
          "commands": [],
          "content": "variable \"aws_region\" {\n  description = \"Target AWS region\"\n  type        = string\n  default     = \"us-east-1\"\n}\n\nvariable \"instance_count\" {\n  description = \"Number of instances to provision\"\n  type        = number\n  default     = 2\n}",
          "explanation": "Declares documented, type-checked input variables with defaults.",
          "expectedOutput": "variables.tf validated and saved."
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Understand Supported Terraform Variable Types",
          "commands": [],
          "content": "`string` (\"us-east-1\"), `number` (2), `bool` (true), `list(string)` ([\"a\", \"b\"]), `map(string)` ({ env = \"prod\" }), `object({...})` (structured schema).",
          "explanation": "Correctly matches Terraform primitive and complex types to examples.",
          "expectedOutput": "Knowledge check validated successfully."
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Provide Environment Values via `terraform.tfvars`",
          "commands": [],
          "content": "aws_region     = \"us-west-2\"\ninstance_count = 3",
          "explanation": "Supplies environment-specific overrides without touching core `.tf` declarations.",
          "expectedOutput": "terraform.tfvars validated and saved."
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Define and Retrieve Output Values",
          "commands": [
            "terraform output"
          ],
          "explanation": "Prints all declared output values from the current Terraform state.",
          "expectedOutput": "Output key-value pairs displayed."
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Define Reusable Local Values",
          "commands": [],
          "content": "locals {\n  project_name = \"nexora\"\n  environment  = \"dev\"\n  common_tags = {\n    Project     = local.project_name\n    Environment = local.environment\n    ManagedBy   = \"Terraform\"\n  }\n}",
          "explanation": "Centralizes reusable metadata tags inside `locals`.",
          "expectedOutput": "locals.tf validated and saved."
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Use Conditional Expressions for Instance Sizing",
          "commands": [],
          "content": "instance_type = var.environment == \"prod\" ? \"t3.large\" : \"t3.micro\"",
          "explanation": "Selects `t3.large` in production and cost-saving `t3.micro` in non-production environments.",
          "expectedOutput": "Conditional expression validated."
        }
      ],
      "verificationSteps": [
        "All four HCL editors pass validation.",
        "`terraform output` runs successfully."
      ],
      "troubleshooting": [
        "In HCL ternary expressions, both `?` and `:` are required.",
        "Commit `.tfvars.example` templates instead of secret-bearing `.tfvars` files."
      ]
    }
  },
  "terraform-assignment-05": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "Terraform needs to remember which real cloud resources correspond to your .tf code. Where is that mapping stored?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "The state file can live locally or in a remote S3 backend with locking to prevent concurrent team edits."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Use state CLI commands to inspect tracked resources, plan to detect manual drift, and import to bring existing buckets under management."
    },
    "solution": {
      "title": "Complete Solution — Managing Terraform State and Remote Backends",
      "overview": "Covers state fundamentals, CLI inspection, S3 remote backend with encryption, locking/security practices, drift detection, and importing an existing S3 bucket.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Understand `terraform.tfstate`",
          "commands": [],
          "content": "It maps HCL configuration blocks to real cloud resource IDs, tracks dependencies and attributes, and enables accurate plans and updates.",
          "explanation": "State is Terraform's authoritative link between code and real-world infrastructure.",
          "expectedOutput": "Knowledge check validated successfully."
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Inspect State Using CLI Commands",
          "commands": [
            "terraform state list",
            "terraform show"
          ],
          "explanation": "Lists tracked resource addresses and displays current resource attributes stored in state.",
          "expectedOutput": "List of resource addresses and state details."
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Compare Local vs Remote State",
          "commands": [],
          "content": "Remote backends store a single shared source of truth centrally, support state locking to prevent concurrent corruption, and keep sensitive state out of Git.",
          "explanation": "Essential for team collaboration and data protection.",
          "expectedOutput": "Knowledge check validated successfully."
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Configure an S3 Remote Backend",
          "commands": [],
          "content": "terraform {\n  backend \"s3\" {\n    bucket  = \"nexora-terraform-state-prod\"\n    key     = \"global/terraform.tfstate\"\n    region  = \"us-east-1\"\n    encrypt = true\n  }\n}",
          "explanation": "Stores state centrally in S3 with encryption at rest enabled.",
          "expectedOutput": "S3 remote backend configuration validated."
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Understand State Locking and Security Practices",
          "commands": [],
          "content": "Enable state locking (e.g., S3 lockfile/DynamoDB), server-side encryption, S3 versioning for backups, and least-privilege IAM access.",
          "explanation": "Protects state against concurrent edits, leaks, and accidental corruption.",
          "expectedOutput": "Knowledge check validated successfully."
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Detect Infrastructure Drift",
          "commands": [
            "terraform plan -refresh-only"
          ],
          "explanation": "Compares live infrastructure against state without changing cloud resources.",
          "expectedOutput": "Refresh-only drift report displayed."
        },
        {
          "taskId": "task-7",
          "title": "Task 7 — Import Existing S3 Bucket",
          "commands": [
            "terraform import aws_s3_bucket.legacy nexora-legacy-bucket"
          ],
          "explanation": "Registers the existing `nexora-legacy-bucket` under Terraform address `aws_s3_bucket.legacy`.",
          "expectedOutput": "Import successful!"
        }
      ],
      "verificationSteps": [
        "`backend.tf` includes S3 backend configuration with `encrypt = true`.",
        "Drift check and legacy bucket import complete successfully."
      ],
      "troubleshooting": [
        "Verify argument order for `terraform import`: `<ADDRESS> <REAL_ID>`.",
        "Never commit `terraform.tfstate` or `terraform.tfstate.backup` to Git."
      ]
    }
  },
  "terraform-assignment-06": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "Copying the same resource blocks for every environment creates maintenance pain. How do you package reusable Terraform code?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "A root module calls child modules stored in reusable folders, while workspaces isolate state per environment."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Expose child module attributes via outputs so the root module can read them, and add lifecycle rules to protect critical resources."
    },
    "solution": {
      "title": "Complete Solution — Modules, Workspaces and Best Practices",
      "overview": "Builds a reusable S3 child module with root invocation and outputs, manages `dev`/`prod` workspaces, configures lifecycle safety rules, and reviews production standards.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Differentiate Root Modules and Child Modules",
          "commands": [],
          "content": "The root module is the working directory where `terraform` commands run; child modules are reusable sub-configurations called via `module` blocks.",
          "explanation": "Core concept behind modular Terraform architecture.",
          "expectedOutput": "Knowledge check validated successfully."
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Create Reusable S3 Child Module",
          "commands": [],
          "content": "resource \"aws_s3_bucket\" \"this\" {\n  bucket = var.bucket_name\n}",
          "explanation": "Accepts `var.bucket_name` so any caller can reuse the module cleanly.",
          "expectedOutput": "Child module main.tf validated."
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Call S3 Child Module from Root Configuration",
          "commands": [],
          "content": "module \"app_storage\" {\n  source      = \"./modules/s3_bucket\"\n  bucket_name = \"nexora-app-storage-001\"\n}",
          "explanation": "Invokes the local child module and supplies its required input variable.",
          "expectedOutput": "Root module call validated."
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Configure Module Outputs",
          "commands": [],
          "content": "output \"bucket_id\" {\n  value = aws_s3_bucket.this.id\n}\n\noutput \"bucket_arn\" {\n  value = aws_s3_bucket.this.arn\n}",
          "explanation": "Exports created bucket identifiers for consumption by the root module or other resources.",
          "expectedOutput": "Module outputs validated."
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Create and Manage Terraform Workspaces",
          "commands": [
            "terraform workspace new dev",
            "terraform workspace new prod",
            "terraform workspace list",
            "terraform workspace select dev",
            "terraform workspace show"
          ],
          "explanation": "Creates isolated state workspaces for `dev` and `prod`, lists all workspaces, selects `dev`, and confirms active workspace.",
          "expectedOutput": "Active workspace displayed as `dev`."
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Configure Resource Lifecycle Rules",
          "commands": [],
          "content": "resource \"aws_s3_bucket\" \"critical\" {\n  bucket = \"nexora-critical-data\"\n\n  lifecycle {\n    create_before_destroy = true\n    prevent_destroy       = true\n    ignore_changes        = [tags]\n  }\n}",
          "explanation": "Protects critical resources against downtime replacements, accidental deletes, and unwanted tag drift.",
          "expectedOutput": "Lifecycle rules validated."
        },
        {
          "taskId": "task-7",
          "title": "Task 7 — Review Terraform Best Practices",
          "commands": [],
          "content": "Use reusable modules and variables, pin provider versions, review `terraform plan` before applying, protect remote state, use Git version control, and enforce least-privilege IAM.",
          "explanation": "Standard production Terraform engineering checklist.",
          "expectedOutput": "Knowledge check validated successfully."
        }
      ],
      "verificationSteps": [
        "Child module `main.tf`, root module call, child `outputs.tf`, and `lifecycle.tf` all validate.",
        "Workspace commands create, list, select, and show `dev`."
      ],
      "troubleshooting": [
        "Use `terraform workspace select dev` before `terraform workspace show` so the active workspace matches `dev`.",
        "Make sure `lifecycle.tf` includes all three attributes: `create_before_destroy`, `prevent_destroy`, and `ignore_changes`."
      ]
    }
  },
  "terraform-assignment-07": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "Building a complete Terraform project starts with clean file separation for providers, variables, resources, and outputs. What goes in each file?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "Initialize the working directory, format and validate the HCL files, preview the execution plan, and apply to create the tagged S3 bucket."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Verify the created bucket attributes in Terraform state before running destroy to clean up all provisioned resources safely."
    },
    "solution": {
      "title": "Complete Solution — Building & Deploying Infrastructure Using Terraform",
      "overview": "Completes Nexora's end-to-end Terraform AWS S3 deployment project with parameterized config, tagging, dual verification, state inspection, and safe cleanup.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Create `nexora-terraform-s3` Project Directory",
          "commands": [
            "mkdir nexora-terraform-s3",
            "cd nexora-terraform-s3",
            "touch provider.tf variables.tf terraform.tfvars main.tf outputs.tf"
          ],
          "explanation": "Scaffolds the project directory and all five standard Terraform files.",
          "expectedOutput": "Directory and five files created."
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Configure AWS Provider with Region Variable",
          "commands": [],
          "content": "terraform {\n  required_providers {\n    aws = {\n      source  = \"hashicorp/aws\"\n      version = \"~> 5.0\"\n    }\n  }\n}\n\nprovider \"aws\" {\n  region = var.aws_region\n}",
          "explanation": "Uses `var.aws_region` so the provider adapts cleanly across environments.",
          "expectedOutput": "Project provider.tf validated."
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Define Variables and `terraform.tfvars`",
          "commands": [],
          "content": "variables.tf:\nvariable \"aws_region\" {\n  type    = string\n  default = \"us-east-1\"\n}\n\nvariable \"bucket_name\" {\n  type = string\n}\n\nterraform.tfvars:\naws_region  = \"us-east-1\"\nbucket_name = \"nexora-app-storage\"",
          "explanation": "Declares inputs in `variables.tf` and assigns concrete environment values in `terraform.tfvars`.",
          "expectedOutput": "Project variables.tf and terraform.tfvars validated."
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Define Tagged S3 Bucket Resource in `main.tf`",
          "commands": [],
          "content": "resource \"aws_s3_bucket\" \"nexora_storage\" {\n  bucket = var.bucket_name\n\n  tags = {\n    Project     = \"Nexora\"\n    Environment = \"dev\"\n    ManagedBy   = \"Terraform\"\n  }\n}",
          "explanation": "Creates the S3 bucket referencing `var.bucket_name` with standard governance tags.",
          "expectedOutput": "Project main.tf validated."
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Define Outputs, Init, Format, and Validate",
          "commands": [
            "terraform init",
            "terraform fmt",
            "terraform validate"
          ],
          "explanation": "Downloads providers, normalizes HCL formatting, and validates the configuration.",
          "expectedOutput": "Success! The configuration is valid."
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Plan, Apply, and Verify Bucket",
          "commands": [
            "terraform plan",
            "terraform apply",
            "terraform output",
            "aws s3 ls"
          ],
          "explanation": "Previews and applies infrastructure, then verifies via both Terraform output and AWS CLI.",
          "expectedOutput": "Bucket provisioned and listed in `aws s3 ls`."
        },
        {
          "taskId": "task-7",
          "title": "Task 7 — Inspect State and Safely Destroy",
          "commands": [
            "terraform state list",
            "terraform state show aws_s3_bucket.nexora_storage",
            "terraform destroy"
          ],
          "explanation": "Inspects managed state and safely removes temporary learning resources.",
          "expectedOutput": "State shown and `Destroy complete!`"
        }
      ],
      "verificationSteps": [
        "All three HCL/tfvars editor submissions validate.",
        "Bucket is planned, applied, verified via `aws s3 ls`, inspected in state, and destroyed."
      ],
      "troubleshooting": [
        "Remember to enter `nexora-terraform-s3` before running `touch` and Terraform commands.",
        "Both `variables.tf` and `terraform.tfvars` must contain `aws_region` and `bucket_name`."
      ]
    }
  }
};
