/**
 * DevOps Learning Platform — 7 Practical Terraform Assignments (Nexora Technologies)
 * Authoritative Nexora content preserved (completion-based validation, no scoring).
 */

const TERRAFORM_ASSIGNMENTS = [
  {
    id: "terraform-assignment-01",
    number: "01",
    title: "Assignment 01 — Introducing Infrastructure as Code and Terraform",
    shortTitle: "Introducing Infrastructure as Code and Terraform",
    level: "Beginner",
    subtopicNumber: "01",
    subtopicId: "terraform-01",
    subtopicTitle: "Introduction to Infrastructure as Code and Terraform",
    scenario:
      "Nexora Technologies currently creates cloud infrastructure manually through provider dashboards. As the company starts managing multiple environments, this approach is becoming difficult to maintain and reproduce.\n\nThe engineering team wants to understand Infrastructure as Code and evaluate how Terraform can improve infrastructure management.\n\nYou have been assigned to explore IaC concepts and prepare an infrastructure automation approach for the company.",
    objective:
      "Understand Infrastructure as Code, identify benefits of automation, explore Terraform and supported providers, compare declarative vs imperative approaches, and examine a sample HCL S3 bucket configuration.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Identify Challenges of Manual Infrastructure",
        type: "knowledge",
        problem:
          "Examine how cloud infrastructure is traditionally created through provider dashboards at Nexora Technologies.",
        instruction:
          "Select the key challenges of managing multiple environments manually.",
        options: [
          "Error-prone configuration drift, slow provisioning, lack of version control, and difficulty reproducing identical dev/staging/prod environments.",
          "Manual clicking automatically generates unit-tested Git commits.",
          "Provider dashboards prevent creating more than one virtual machine.",
          "Manual infrastructure cannot be accessed over HTTPS.",
        ],
        correctOption: 0,
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Understand Benefits of Infrastructure as Code",
        type: "knowledge",
        problem:
          "Explain how Infrastructure as Code addresses repetitive infrastructure management.",
        instruction:
          "Select the core advantages of managing infrastructure as code.",
        options: [
          "Automation, environment consistency, Git version control, module reusability, and scalability across projects.",
          "Eliminating all cloud provider billing charges permanently.",
          "Replacing application source code with YAML.",
          "Running databases inside browser localStorage.",
        ],
        correctOption: 0,
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Explore Terraform and Supported Providers",
        type: "knowledge",
        problem:
          "Explore Terraform and identify the infrastructure providers it supports.",
        instruction:
          "Select the statement that accurately describes Terraform providers.",
        options: [
          "Terraform uses provider plugins to manage AWS, Azure, Google Cloud, Kubernetes, GitHub, and many other services using one consistent workflow.",
          "Terraform only works with AWS S3 and cannot manage Kubernetes or GitHub.",
          "Terraform replaces Docker containers at runtime.",
          "Providers are hardcoded inside Linux kernel modules.",
        ],
        correctOption: 0,
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Compare Declarative vs Imperative Approaches",
        type: "knowledge",
        problem:
          "Compare declarative and imperative approaches and how Terraform reaches a desired state.",
        instruction:
          "How does Terraform's declarative approach work?",
        options: [
          "You declare the desired end state in HCL; Terraform compares current state with desired state and determines the create/update/destroy actions automatically.",
          "You write step-by-step procedural loops telling the cloud API every HTTP call in exact order.",
          "Terraform deletes all resources before every run regardless of changes.",
          "Declarative means infrastructure cannot be updated after creation.",
        ],
        correctOption: 0,
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Examine a Sample Terraform S3 Configuration",
        type: "editor",
        targetFile: "sample_s3.tf",
        problem:
          "Examine and write a basic Terraform HCL configuration defining an `aws_s3_bucket` resource.",
        instruction:
          "Write a `resource \"aws_s3_bucket\" \"nexora_bucket\"` block with a `bucket` argument in `sample_s3.tf`.",
      },
    ],
    completionCriteria: [
      "Infrastructure as Code and its benefits are understood.",
      "Terraform's purpose and supported providers are identified.",
      "Manual infrastructure management is compared with IaC.",
      "Declarative and imperative approaches are understood.",
      "A basic Terraform resource configuration can be explained.",
    ],
  },
  {
    id: "terraform-assignment-02",
    number: "02",
    title: "Assignment 02 — Installing Terraform, Configuring Providers and Understanding the Workflow",
    shortTitle: "Installing Terraform, Configuring Providers & Workflow",
    level: "Beginner",
    subtopicNumber: "02",
    subtopicId: "terraform-02",
    subtopicTitle: "Installing Terraform, Providers & Workflow",
    scenario:
      "Nexora Technologies has decided to use Terraform to manage its AWS infrastructure. However, the engineering team needs a standardized local environment and a reliable workflow for managing infrastructure changes.\n\nYou have been assigned to prepare the Terraform environment and understand the complete Terraform CLI workflow.",
    objective:
      "Verify Terraform installation, configure the AWS provider and credentials safely, create a standard project structure, and run init, fmt, validate, plan, apply, and destroy.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Verify Terraform Installation",
        type: "terminal",
        problem:
          "Verify the Terraform CLI installation on your machine.",
        instruction: "Run `terraform --version` (or `terraform version`).",
        commands: ["terraform --version"],
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Configure AWS Provider",
        type: "editor",
        targetFile: "provider.tf",
        problem:
          "Configure the AWS provider with `required_providers` (`hashicorp/aws`), version constraint, and `region`.",
        instruction:
          "Write `provider.tf` containing `terraform { required_providers { aws = ... } }` and `provider \"aws\"`.",
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Configure AWS Credentials Safely",
        type: "terminal",
        problem:
          "Configure AWS credentials via AWS CLI and verify the identity without hardcoding secrets in `.tf` files.",
        instruction:
          "Run `aws configure` and `aws sts get-caller-identity`.",
        commands: ["aws configure", "aws sts get-caller-identity"],
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Create Standard Terraform Project Structure",
        type: "terminal",
        problem:
          "Create a Terraform project containing `main.tf`, `provider.tf`, `variables.tf`, `outputs.tf`, `terraform.tfvars`, and `.gitignore`.",
        instruction:
          "Create the required files using `touch main.tf provider.tf variables.tf outputs.tf terraform.tfvars .gitignore`.",
        commands: [
          "touch main.tf provider.tf variables.tf outputs.tf terraform.tfvars .gitignore",
        ],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Initialize the Terraform Project",
        type: "terminal",
        problem:
          "Initialize the project so Terraform downloads the required AWS provider plugin.",
        instruction: "Run `terraform init`.",
        commands: ["terraform init"],
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Format and Validate Configuration",
        type: "terminal",
        problem:
          "Format HCL files canonically and validate configuration syntax.",
        instruction: "Run `terraform fmt` and `terraform validate`.",
        commands: ["terraform fmt", "terraform validate"],
      },
      {
        id: "task-7",
        order: 7,
        title: "Task 7 — Run Plan, Apply, and Destroy",
        type: "terminal",
        problem:
          "Review proposed changes with plan, provision with apply, and clean up with destroy.",
        instruction:
          "Run `terraform plan`, `terraform apply`, and `terraform destroy`.",
        commands: ["terraform plan", "terraform apply", "terraform destroy"],
      },
    ],
    completionCriteria: [
      "Terraform is installed successfully.",
      "AWS provider configuration is understood.",
      "AWS credentials are configured securely.",
      "A basic Terraform project structure is created.",
      "Initialization, formatting, and validation work correctly.",
      "Plan, apply, and destroy workflows are understood.",
    ],
  },
  {
    id: "terraform-assignment-03",
    number: "03",
    title: "Assignment 03 — Working with Terraform Configuration and Core Resources",
    shortTitle: "Working with Terraform Configuration and Core Resources",
    level: "Intermediate",
    subtopicNumber: "03",
    subtopicId: "terraform-03",
    subtopicTitle: "HCL Configuration, Data Sources & Dependencies",
    scenario:
      "Nexora Technologies wants to automate the creation of basic AWS infrastructure. The team needs to understand how Terraform configuration files define resources and retrieve information about existing infrastructure.\n\nYou have been assigned to create and inspect infrastructure configurations using HCL.",
    objective:
      "Write HCL resource blocks, configure data sources (`aws_caller_identity`), understand implicit and explicit (`depends_on`) dependencies, and inspect Terraform state.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Understand HCL Resource Block Anatomy",
        type: "knowledge",
        problem:
          "Identify the parts of a Terraform resource block: `resource \"aws_s3_bucket\" \"app_logs\" { bucket = \"...\" }`.",
        instruction:
          "Select the accurate breakdown of block type, resource type, local name, and arguments.",
        options: [
          "`resource` is the block type, `aws_s3_bucket` is the provider resource type, `app_logs` is the local Terraform name, and `bucket` is a configuration argument.",
          "`aws_s3_bucket` is the local variable name and `app_logs` is the AWS Region.",
          "`resource` is a bash shell command.",
          "Local resource names must be globally unique across all AWS accounts.",
        ],
        correctOption: 0,
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Define an AWS S3 Bucket Resource",
        type: "editor",
        targetFile: "s3.tf",
        problem:
          "Define an `aws_s3_bucket` resource block in `s3.tf`.",
        instruction:
          "Write `resource \"aws_s3_bucket\" \"nexora_assets\"` with a `bucket` name in `s3.tf`.",
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Configure an `aws_caller_identity` Data Source",
        type: "editor",
        targetFile: "data.tf",
        problem:
          "Retrieve current AWS account information using the `aws_caller_identity` data source.",
        instruction:
          "Write `data \"aws_caller_identity\" \"current\" {}` in `data.tf`.",
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Configure Implicit Dependencies (EC2 + Security Group)",
        type: "editor",
        targetFile: "compute.tf",
        problem:
          "Define an `aws_instance` referencing `aws_security_group` via `vpc_security_group_ids` so Terraform infers an implicit dependency.",
        instruction:
          "Write `aws_security_group` and `aws_instance` in `compute.tf` referencing `aws_security_group.<name>.id`.",
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Configure Explicit Dependencies (`depends_on`)",
        type: "knowledge",
        problem:
          "Examine when `depends_on` is used in Terraform.",
        instruction:
          "When should you use the `depends_on` meta-argument?",
        options: [
          "Only when a resource relies on hidden side effects of another resource that are not expressed through attribute references.",
          "On every single resource block even when attributes already reference each other.",
          "To disable `terraform destroy`.",
          "To install the AWS CLI.",
        ],
        correctOption: 0,
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Inspect Managed Resources and State",
        type: "terminal",
        problem:
          "Inspect Terraform-managed resources and their current state details.",
        instruction:
          "Run `terraform state list`, `terraform state show aws_s3_bucket.nexora_assets`, and `terraform show`.",
        commands: [
          "terraform state list",
          "terraform state show aws_s3_bucket.nexora_assets",
          "terraform show",
        ],
      },
    ],
    completionCriteria: [
      "HCL configuration structure is understood.",
      "Resource blocks are configured correctly.",
      "Data sources are used to retrieve existing infrastructure information.",
      "Implicit and explicit dependencies are understood.",
      "Terraform state inspection commands are used correctly.",
    ],
  },
  {
    id: "terraform-assignment-04",
    number: "04",
    title: "Assignment 04 — Managing Variables, Outputs and Expressions in Terraform",
    shortTitle: "Managing Variables, Outputs and Expressions",
    level: "Intermediate",
    subtopicNumber: "04",
    subtopicId: "terraform-04",
    subtopicTitle: "Variables, Outputs, Locals & Expressions",
    scenario:
      "Nexora Technologies currently maintains separate infrastructure configurations for development and production environments. The team wants to avoid hardcoded values and make its Terraform configurations reusable.\n\nYou have been assigned to parameterize the infrastructure configuration using variables, outputs, locals, and conditional expressions.",
    objective:
      "Define typed input variables, supply environment values via `terraform.tfvars`, define and query outputs, reuse `locals`, and write conditional expressions.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Define Input Variables",
        type: "editor",
        targetFile: "variables.tf",
        problem:
          "Create input variables for `aws_region` (`string`) and `instance_count` (`number`) with descriptions and defaults.",
        instruction:
          "Write `variable \"aws_region\"` and `variable \"instance_count\"` in `variables.tf`.",
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Understand Supported Terraform Variable Types",
        type: "knowledge",
        problem:
          "Review Terraform's primitive and complex variable types: string, number, bool, list, map, and object.",
        instruction:
          "Select the accurate pairing of Terraform variable types and examples.",
        options: [
          "`string` (\"us-east-1\"), `number` (2), `bool` (true), `list(string)` ([\"a\", \"b\"]), `map(string)` ({ env = \"prod\" }), `object({...})` (structured schema).",
          "`string` holds only integers while `bool` holds JSON arrays.",
          "Terraform only supports `string` variables.",
          "`list` and `map` are reserved for `outputs.tf` only.",
        ],
        correctOption: 0,
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Provide Environment Values via `terraform.tfvars`",
        type: "editor",
        targetFile: "terraform.tfvars",
        problem:
          "Create `terraform.tfvars` to set `aws_region` and `instance_count` without editing `.tf` source files.",
        instruction:
          "Set `aws_region` and `instance_count` inside `terraform.tfvars`.",
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Define and Retrieve Output Values",
        type: "terminal",
        problem:
          "Retrieve infrastructure output values (such as EC2 public IP) using Terraform CLI.",
        instruction: "Run `terraform output`.",
        commands: ["terraform output"],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Define Reusable Local Values",
        type: "editor",
        targetFile: "locals.tf",
        problem:
          "Create `locals` for `project_name`, `environment`, and `common_tags` in `locals.tf`.",
        instruction:
          "Write a `locals { ... }` block defining `project_name`, `environment`, and `common_tags`.",
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Use Conditional Expressions for Instance Sizing",
        type: "editor",
        targetFile: "conditional.tf",
        problem:
          "Implement a conditional expression selecting `t3.large` when `var.environment == \"prod\"` else `t3.micro`.",
        instruction:
          "Write `instance_type = var.environment == \"prod\" ? \"t3.large\" : \"t3.micro\"` inside `conditional.tf`.",
      },
    ],
    completionCriteria: [
      "Input variables are defined and used correctly.",
      "Different Terraform variable types are understood.",
      "Variable values are managed using `terraform.tfvars`.",
      "Output values display the expected infrastructure information.",
      "Local values are reused in resource configurations.",
      "Conditional expressions produce the expected values.",
    ],
  },
  {
    id: "terraform-assignment-05",
    number: "05",
    title: "Assignment 05 — Managing Terraform State and Remote Backends",
    shortTitle: "Managing Terraform State and Remote Backends",
    level: "Intermediate",
    subtopicNumber: "05",
    subtopicId: "terraform-05",
    subtopicTitle: "Terraform State, Backends, Drift & Imports",
    scenario:
      "Nexora Technologies has started managing multiple AWS resources using Terraform. As more engineers begin working on the infrastructure, the company needs a reliable way to track resource information and prevent conflicting infrastructure changes.\n\nYou have been assigned to examine Terraform state management and understand how remote backends support team collaboration.",
    objective:
      "Inspect `terraform.tfstate`, compare local vs remote backends, configure an S3 remote backend with locking and encryption, detect drift with `-refresh-only`, and import existing resources.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Understand `terraform.tfstate`",
        type: "knowledge",
        problem:
          "Examine `terraform.tfstate` and how Terraform tracks managed resources, IDs, relationships, and metadata.",
        instruction:
          "Why does Terraform maintain a state file (`terraform.tfstate`)?",
        options: [
          "It maps HCL configuration blocks to real cloud resource IDs, tracks dependencies and attributes, and enables accurate plans and updates.",
          "It stores only bash command history.",
          "It is only used to format `.tf` indentation.",
          "It should always be edited manually with a text editor instead of running Terraform.",
        ],
        correctOption: 0,
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Inspect State Using CLI Commands",
        type: "terminal",
        problem:
          "Inspect managed infrastructure using Terraform state commands.",
        instruction:
          "Run `terraform state list` and `terraform show`.",
        commands: ["terraform state list", "terraform show"],
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Compare Local vs Remote State",
        type: "knowledge",
        problem:
          "Compare local and remote state management for teams sharing infrastructure.",
        instruction:
          "Why is a remote backend preferred over local `terraform.tfstate` for teams?",
        options: [
          "Remote backends store a single shared source of truth centrally, support state locking to prevent concurrent corruption, and keep sensitive state out of Git.",
          "Local state automatically syncs over Bluetooth between laptops.",
          "Remote backends disable encryption and IAM permissions.",
          "Local state supports multi-engineer locking natively without a backend.",
        ],
        correctOption: 0,
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Configure an S3 Remote Backend",
        type: "editor",
        targetFile: "backend.tf",
        problem:
          "Configure an S3 remote backend in `backend.tf` with `bucket`, `key`, `region`, and `encrypt = true`.",
        instruction:
          "Write `terraform { backend \"s3\" { ... } }` in `backend.tf` with `bucket`, `key`, `region`, and `encrypt = true`.",
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Understand State Locking and Security Practices",
        type: "knowledge",
        problem:
          "Review state locking, access permissions, encryption, and backup practices.",
        instruction:
          "Which practices protect shared Terraform state?",
        options: [
          "Enable state locking (e.g., S3 lockfile/DynamoDB), server-side encryption, S3 versioning for backups, and least-privilege IAM access.",
          "Commit `terraform.tfstate` to a public GitHub repository.",
          "Disable locking so two engineers can run `apply` simultaneously.",
          "Share unencrypted state files over email.",
        ],
        correctOption: 0,
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Detect Infrastructure Drift",
        type: "terminal",
        problem:
          "Compare Terraform configuration and state against real infrastructure to detect drift.",
        instruction: "Run `terraform plan -refresh-only`.",
        commands: ["terraform plan -refresh-only"],
      },
      {
        id: "task-7",
        order: 7,
        title: "Task 7 — Import Existing S3 Bucket",
        type: "terminal",
        problem:
          "Import an existing S3 bucket (`nexora-legacy-bucket`) into Terraform state.",
        instruction:
          "Run `terraform import aws_s3_bucket.legacy nexora-legacy-bucket`.",
        commands: ["terraform import aws_s3_bucket.legacy nexora-legacy-bucket"],
      },
    ],
    completionCriteria: [
      "Terraform state and its purpose are understood.",
      "State inspection commands work correctly.",
      "Local and remote state approaches are compared.",
      "Remote backend configuration is understood.",
      "State locking and security practices are understood.",
      "Infrastructure drift can be identified.",
      "Existing infrastructure can be imported and represented in Terraform configuration.",
    ],
  },
  {
    id: "terraform-assignment-06",
    number: "06",
    title: "Assignment 06 — Building Terraform Modules, Managing Workspaces and Applying Best Practices",
    shortTitle: "Modules, Workspaces and Best Practices",
    level: "Advanced",
    subtopicNumber: "06",
    subtopicId: "terraform-06",
    subtopicTitle: "Reusable Modules, Workspaces & Lifecycle Rules",
    scenario:
      "Nexora Technologies has multiple applications that require similar infrastructure configurations. The engineering team wants to avoid duplicating Terraform code and needs a structured approach to managing separate deployment environments.\n\nYou have been assigned to create reusable modules and explore Terraform workspaces and lifecycle management.",
    objective:
      "Differentiate root and child modules, build a reusable S3 child module, wire module inputs/outputs, manage Terraform workspaces, configure lifecycle rules, and apply best practices.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Differentiate Root Modules and Child Modules",
        type: "knowledge",
        problem:
          "Examine an existing Terraform project and distinguish root modules from child modules.",
        instruction:
          "What is the difference between a root module and a child module?",
        options: [
          "The root module is the working directory where `terraform` commands run; child modules are reusable sub-configurations called via `module` blocks.",
          "Child modules cannot accept input variables.",
          "Root modules cannot contain `provider` blocks.",
          "Child modules are stored only in `/etc/passwd`.",
        ],
        correctOption: 0,
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Create Reusable S3 Child Module",
        type: "editor",
        targetFile: "modules/s3_bucket/main.tf",
        problem:
          "Create the reusable S3 child module resource definition accepting `var.bucket_name`.",
        instruction:
          "Write `resource \"aws_s3_bucket\" \"this\"` using `bucket = var.bucket_name` in `modules/s3_bucket/main.tf`.",
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Call S3 Child Module from Root Configuration",
        type: "editor",
        targetFile: "root_module.tf",
        problem:
          "Call the S3 child module from the root configuration and pass `bucket_name`.",
        instruction:
          "Write `module \"app_storage\"` with `source = \"./modules/s3_bucket\"` and `bucket_name` in `root_module.tf`.",
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Configure Module Outputs",
        type: "editor",
        targetFile: "modules/s3_bucket/outputs.tf",
        problem:
          "Expose the created bucket ID/ARN from the child module.",
        instruction:
          "Define `output \"bucket_id\"` and `output \"bucket_arn\"` in `modules/s3_bucket/outputs.tf`.",
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Create and Manage Terraform Workspaces",
        type: "terminal",
        problem:
          "Create and switch between isolated Terraform workspaces for separate environments.",
        instruction:
          "Run `terraform workspace new dev`, `terraform workspace new prod`, `terraform workspace list`, `terraform workspace select dev`, and `terraform workspace show`.",
        commands: [
          "terraform workspace new dev",
          "terraform workspace new prod",
          "terraform workspace list",
          "terraform workspace select dev",
          "terraform workspace show",
        ],
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Configure Resource Lifecycle Rules",
        type: "editor",
        targetFile: "lifecycle.tf",
        problem:
          "Configure `lifecycle` rules (`create_before_destroy`, `prevent_destroy`, `ignore_changes`).",
        instruction:
          "Write a `lifecycle { ... }` block including `create_before_destroy`, `prevent_destroy`, and `ignore_changes` in `lifecycle.tf`.",
      },
      {
        id: "task-7",
        order: 7,
        title: "Task 7 — Review Terraform Best Practices",
        type: "knowledge",
        problem:
          "Review Nexora Technologies' Terraform engineering standards.",
        instruction:
          "Select the complete set of Terraform production best practices.",
        options: [
          "Use reusable modules and variables, pin provider versions, review `terraform plan` before applying, protect remote state, use Git version control, and enforce least-privilege IAM.",
          "Hardcode AWS secret keys in `main.tf` and skip `terraform plan`.",
          "Run `terraform destroy` blindly in production without review.",
          "Never use `.gitignore` or version constraints.",
        ],
        correctOption: 0,
      },
    ],
    completionCriteria: [
      "Root and child modules are understood.",
      "A reusable S3 module is created.",
      "Module inputs and outputs work correctly.",
      "Terraform workspaces are created and managed.",
      "Lifecycle rules are configured and understood.",
      "Infrastructure code follows the identified best practices.",
    ],
  },
  {
    id: "terraform-assignment-07",
    number: "07",
    title: "Assignment 07 — Building and Deploying Infrastructure Using Terraform",
    shortTitle: "Building & Deploying Infrastructure Using Terraform",
    level: "Advanced",
    subtopicNumber: "07",
    subtopicId: "terraform-07",
    subtopicTitle: "End-to-End Terraform AWS Deployment Project",
    scenario:
      "Nexora Technologies needs a dedicated AWS S3 bucket to store application-related files. The company wants the bucket to be created and managed entirely through Terraform instead of manually configuring it through the AWS Console.\n\nYou have been assigned to implement the company's first complete Terraform deployment project.",
    objective:
      "Create `nexora-terraform-s3`, configure provider/variables/tfvars/main/outputs, run init/fmt/validate/plan/apply, verify via Terraform outputs & AWS CLI, inspect state, and safely destroy learning resources.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Create `nexora-terraform-s3` Project Directory",
        type: "terminal",
        problem:
          "Create the project directory `nexora-terraform-s3`, enter it, and create the five configuration files.",
        instruction:
          "Run `mkdir nexora-terraform-s3`, `cd nexora-terraform-s3`, and `touch provider.tf variables.tf terraform.tfvars main.tf outputs.tf`.",
        commands: [
          "mkdir nexora-terraform-s3",
          "cd nexora-terraform-s3",
          "touch provider.tf variables.tf terraform.tfvars main.tf outputs.tf",
        ],
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Configure AWS Provider with Region Variable",
        type: "editor",
        targetFile: "provider.tf",
        problem:
          "Configure `hashicorp/aws` provider with version constraint and `region = var.aws_region`.",
        instruction:
          "Write `provider.tf` referencing `var.aws_region` and `hashicorp/aws`.",
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Define Variables and `terraform.tfvars`",
        type: "editor",
        targetFile: "variables.tf",
        secondaryFile: "terraform.tfvars",
        problem:
          "Define `aws_region` and `bucket_name` in `variables.tf` and set values in `terraform.tfvars`.",
        instruction:
          "Write both `variables.tf` and `terraform.tfvars` defining `aws_region` and `bucket_name`.",
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Define Tagged S3 Bucket Resource in `main.tf`",
        type: "editor",
        targetFile: "main.tf",
        problem:
          "Create `aws_s3_bucket` using `var.bucket_name` with tags identifying Project, Environment, and ManagedBy.",
        instruction:
          "Write `resource \"aws_s3_bucket\" \"nexora_storage\"` using `var.bucket_name` and `tags` in `main.tf`.",
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Define Outputs, Init, Format, and Validate",
        type: "terminal",
        problem:
          "Initialize, format, and validate your `nexora-terraform-s3` project.",
        instruction:
          "Run `terraform init`, `terraform fmt`, and `terraform validate`.",
        commands: ["terraform init", "terraform fmt", "terraform validate"],
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Plan, Apply, and Verify Bucket",
        type: "terminal",
        problem:
          "Review the plan, apply the configuration, and verify via `terraform output` and `aws s3 ls`.",
        instruction:
          "Run `terraform plan`, `terraform apply`, `terraform output`, and `aws s3 ls`.",
        commands: [
          "terraform plan",
          "terraform apply",
          "terraform output",
          "aws s3 ls",
        ],
      },
      {
        id: "task-7",
        order: 7,
        title: "Task 7 — Inspect State and Safely Destroy",
        type: "terminal",
        problem:
          "Inspect state (`terraform state list`, `terraform state show aws_s3_bucket.nexora_storage`) and destroy the learning bucket.",
        instruction:
          "Run `terraform state list`, `terraform state show aws_s3_bucket.nexora_storage`, and `terraform destroy`.",
        commands: [
          "terraform state list",
          "terraform state show aws_s3_bucket.nexora_storage",
          "terraform destroy",
        ],
      },
    ],
    completionCriteria: [
      "A Terraform project is created with the required configuration files.",
      "AWS provider configuration is valid.",
      "Input variables and outputs are configured correctly.",
      "An S3 bucket is provisioned successfully.",
      "Terraform initialization, formatting, validation, planning, and application are completed.",
      "The created resource is verified through Terraform and AWS CLI.",
      "Terraform state is inspected successfully.",
      "Learning infrastructure is safely destroyed.",
    ],
  },
];

function getTerraformAssignmentById(assignmentId) {
  return TERRAFORM_ASSIGNMENTS.find((a) => a.id === assignmentId) || null;
}

function sanitizeTerraformAssignmentForLearner(assignment) {
  if (!assignment) return null;
  return {
    ...assignment,
    tasks: assignment.tasks.map((t) => {
      const { commands, correctOption, ...safeTask } = t;
      return safeTask;
    }),
  };
}

function createInitialTerraformEnvState(assignmentId) {
  return {
    assignmentId,
    cwd: "nexora",
    dirs: ["nexora"],
    files: {},
    initialized: false,
    resources:
      assignmentId === "terraform-assignment-03" ||
      assignmentId === "terraform-assignment-04" ||
      assignmentId === "terraform-assignment-05"
        ? [{ address: "aws_s3_bucket.nexora_assets", id: "nexora-assets-bucket", arn: "arn:aws:s3:::nexora-assets-bucket" }]
        : [],
    workspaces: ["default"],
    currentWorkspace: "default",
    flags: {},
  };
}

module.exports = {
  TERRAFORM_ASSIGNMENTS,
  getTerraformAssignmentById,
  sanitizeTerraformAssignmentForLearner,
  createInitialTerraformEnvState,
};
