const { Z, F, B, P, C, V, L, N, K, S, chain, g } = require('./lib');

module.exports = {
  id: '07',
  title: 'Real-World Terraform Project and Deployment',
  subs: [
    // 07.1 Project Overview
    {
      id: '07.1',
      title: 'Project Overview',
      steps: [
        S(
          'In this practical project, you provision an AWS S3 bucket using Terraform files instead of the AWS Console.',
          {
            pz: Z('Project Files', 24, 50, 38, 78, 'soft'),
            f1: F('provider.tf', 15, 34, 'soft', 'AWS plugin', 12),
            f2: F('variables.tf', 33, 34, 'soft', 'inputs', 12),
            f3: F('main.tf', 15, 66, 'brand', 'S3 bucket', 12),
            f4: F('outputs.tf', 33, 66, 'soft', 'ARN & name', 12),
          }
        ),
        S(
          'You will initialize Terraform, validate the configuration and inspect the execution plan.',
          {
            wf: B('init -> plan -> apply', 58, 50, 'brand', 'Terraform workflow', 22),
          },
          { edges: [['pz', 'wf', 'runs', 'base']] }
        ),
        S(
          'Terraform deploys the S3 bucket to AWS and prints its name and ARN outputs.',
          {
            s3: V('AWS S3 Bucket', 86, 32, 'ok', 'provisioned', 18),
            out: B('Outputs', 86, 70, 'soft', 'bucket name & ARN', 18),
          },
          { edges: [['pz', 'wf'], ['wf', 's3', 'creates', 'ok'], ['wf', 'out', 'prints', 'ok']] }
        ),
        S(
          'Finally, you inspect Terraform state and clean up the learning bucket with terraform destroy.',
          {
            wf: { tone: 'ok', sub: 'deploy + cleanup' },
            s3: { sub: 'verified & cleaned up' },
          }
        ),
      ],
      m: {
        h: 580,
        def: {
          pz: g(50, 22, 92, 36),
          f1: g(26, 16, 36),
          f2: g(74, 16, 36),
          f3: g(26, 32, 36),
          f4: g(74, 32, 36),
          wf: g(50, 56, 62),
          s3: g(26, 84, 42),
          out: g(74, 84, 42),
        },
        edges: {
          1: [['pz', 'wf', 'runs']],
          2: [['pz', 'wf'], ['wf', 's3', 'creates', 'ok'], ['wf', 'out', 'prints', 'ok']],
        },
      },
    },

    // 07.2 Prerequisites
    {
      id: '07.2',
      title: 'Prerequisites',
      steps: [
        S(
          'Before starting, make sure Terraform CLI and AWS CLI are both installed on your workstation.',
          {
            tf: B('Terraform CLI', 24, 28, 'brand', 'installed', 22),
            cli: B('AWS CLI', 76, 28, 'soft', 'installed', 22),
          }
        ),
        S(
          'Configure AWS credentials (aws configure) connected to an active AWS account.',
          {
            cred: B('AWS Credentials', 50, 58, 'soft', 'account authenticated', 26),
          },
          { edges: [['cli', 'cred', 'configures', 'ok'], ['tf', 'cred', 'uses']] }
        ),
        S(
          'Ensure your IAM user or role has permissions to create, tag and delete S3 buckets.',
          {
            iam: B('IAM S3 Permissions', 50, 84, 'ok', 's3:Create · Tag · Delete', 30),
          },
          { edges: [['cred', 'iam', 'authorizes', 'ok']] }
        ),
        S(
          'With all prerequisites verified, you are ready to build the Terraform S3 project.',
          {
            tf: { tone: 'ok' },
            cli: { tone: 'ok' },
            cred: { tone: 'ok' },
          }
        ),
      ],
      m: {
        h: 560,
        def: {
          tf: g(26, 16, 42),
          cli: g(74, 16, 42),
          cred: g(50, 48, 62),
          iam: g(50, 80, 68),
        },
        edges: {
          1: [['cli', 'cred', 'configures', 'ok'], ['tf', 'cred', 'uses']],
          2: [['cred', 'iam', 'authorizes', 'ok']],
        },
      },
    },

    // 07.3 Create the Project Directory
    {
      id: '07.3',
      title: 'Create the Project Directory',
      steps: [
        S(
          'Start in your workspace root directory before creating project configuration files.',
          {
            ws: Z('Workspace', 50, 50, 74, 76, 'soft'),
            cwd: P('Current folder: ~/', 50, 32, 'plain'),
          }
        ),
        S(
          'Run mkdir terraform-s3-project to create an isolated directory for the project.',
          {
            dir: B('terraform-s3-project/', 50, 68, 'brand', 'new project root', 28),
          },
          {
            edges: [['cwd', 'dir', 'mkdir', 'ok']],
            term: ['$ mkdir terraform-s3-project'],
          }
        ),
        S(
          'Run cd terraform-s3-project so every Terraform command operates inside this root module.',
          {
            cwd: { text: 'CWD: terraform-s3-project/', tone: 'ok' },
            dir: { tone: 'ok', sub: 'active working directory' },
          },
          {
            edges: [['cwd', 'dir', 'entered', 'ok']],
            term: ['$ cd terraform-s3-project'],
          }
        ),
      ],
      m: {
        h: 520,
        def: {
          ws: g(50, 50, 90, 74),
          cwd: g(50, 26),
          dir: g(50, 68, 66),
        },
        edges: {
          1: [['cwd', 'dir', 'mkdir', 'ok']],
          2: [['cwd', 'dir', 'entered', 'ok']],
        },
      },
    },

    // 07.4 Configure the AWS Provider
    {
      id: '07.4',
      title: 'Configure the AWS Provider',
      steps: [
        S(
          'Create provider.tf inside terraform-s3-project/ to configure the AWS provider.',
          {
            pf: F('provider.tf', 14, 48, 'brand', 'terraform-s3-project/', 14),
          }
        ),
        S(
          'Pin hashicorp/aws with version = "~> 5.0" inside terraform { required_providers }.',
          {
            code: K('provider.tf', ['terraform {', '  required_providers {', '    aws = {', '      source  = "hashicorp/aws"', '      version = "~> 5.0"', '    }', '  }', '}', 'provider "aws" {', '  region = var.aws_region', '}'], 48, 50, 40),
          },
          { edges: [['pf', 'code', 'defines']] }
        ),
        S(
          'Set region = var.aws_region so the deployment region is parameterized via variables.',
          {
            vr: B('var.aws_region', 86, 62, 'soft', 'from variables.tf', 18),
          },
          { edges: [['pf', 'code'], ['vr', 'code', 'supplies region', 'ok']] }
        ),
        S(
          'provider.tf is now ready to connect Terraform to AWS.',
          {
            pf: { tone: 'ok' },
            vr: { tone: 'ok' },
          }
        ),
      ],
      m: {
        h: 600,
        def: {
          pf: g(50, 12, 46),
          code: g(50, 48, 92),
          vr: g(50, 86, 56),
        },
        edges: {
          1: [['pf', 'code', 'defines']],
          2: [['pf', 'code'], ['vr', 'code', 'region', 'ok']],
        },
      },
    },

    // 07.5 Create Variables
    {
      id: '07.5',
      title: 'Create Variables',
      steps: [
        S(
          'Create variables.tf declaring aws_region (default "ap-south-1") and bucket_name (no default).',
          {
            vtf: K('variables.tf', ['variable "aws_region" {', '  type    = string', '  default = "ap-south-1"', '}', 'variable "bucket_name" {', '  type = string', '}'], 26, 48, 42),
          }
        ),
        S(
          'Create terraform.tfvars to supply a globally unique bucket_name value.',
          {
            tv: K('terraform.tfvars', ['bucket_name = "my-unique-terraform-demo-bucket"'], 74, 30, 44),
          },
          { edges: [['tv', 'vtf', 'sets bucket_name', 'ok']] }
        ),
        S(
          'Terraform merges terraform.tfvars with defaults in variables.tf at runtime.',
          {
            res: B('Resolved Inputs', 74, 72, 'brand', 'region=ap-south-1 · bucket=...', 28),
          },
          { edges: [['vtf', 'res', 'default region'], ['tv', 'res', 'bucket_name', 'ok']] }
        ),
        S(
          'Remember: S3 bucket names must be globally unique across all AWS accounts.',
          {
            res: { tone: 'ok', sub: 'globally unique name set' },
          }
        ),
      ],
      m: {
        h: 580,
        def: {
          vtf: g(50, 22, 92),
          tv: g(50, 56, 94),
          res: g(50, 84, 72),
        },
        edges: {
          1: [['tv', 'vtf', 'sets bucket', 'ok']],
          2: [['vtf', 'res', 'defaults'], ['tv', 'res', 'values', 'ok']],
        },
      },
    },

    // 07.6 Create the S3 Bucket
    {
      id: '07.6',
      title: 'Create the S3 Bucket',
      steps: [
        S(
          'Create main.tf to define the S3 bucket resource.',
          {
            mf: F('main.tf', 14, 48, 'brand', 'resource config', 14),
          }
        ),
        S(
          'Declare resource "aws_s3_bucket" "demo" and set bucket = var.bucket_name.',
          {
            code: K('main.tf', ['resource "aws_s3_bucket" "demo" {', '  bucket = var.bucket_name', '  tags = {', '    Name        = "Terraform Demo Bucket"', '    Environment = "Learning"', '    ManagedBy   = "Terraform"', '  }', '}'], 48, 50, 40),
          },
          { edges: [['mf', 'code', 'defines']] }
        ),
        S(
          'Resource tags label the bucket with Name, Environment and ManagedBy metadata.',
          {
            tags: P('Name · Env · ManagedBy', 86, 50, 'soft'),
          },
          { edges: [['mf', 'code'], ['code', 'tags', 'attaches', 'ok']] }
        ),
        S(
          'main.tf now describes the complete desired aws_s3_bucket.demo resource.',
          {
            mf: { tone: 'ok' },
            tags: { tone: 'ok' },
          }
        ),
      ],
      m: {
        h: 580,
        def: {
          mf: g(50, 12, 46),
          code: g(50, 48, 92),
          tags: g(50, 86),
        },
        edges: {
          1: [['mf', 'code', 'defines']],
          2: [['mf', 'code'], ['code', 'tags', 'attaches', 'ok']],
        },
      },
    },

    // 07.7 Configure Output Values
    {
      id: '07.7',
      title: 'Configure Output Values',
      steps: [
        S(
          'Create outputs.tf to display useful details after the S3 bucket is created.',
          {
            of: F('outputs.tf', 18, 48, 'brand', 'post-apply outputs', 16),
          }
        ),
        S(
          'Define output "s3_bucket_name" and output "s3_bucket_arn" referencing aws_s3_bucket.demo.',
          {
            code: K('outputs.tf', ['output "s3_bucket_name" {', '  value = aws_s3_bucket.demo.bucket', '}', 'output "s3_bucket_arn" {', '  value = aws_s3_bucket.demo.arn', '}'], 58, 48, 44),
          },
          { edges: [['of', 'code', 'defines']] }
        ),
        S(
          'After apply, Terraform reads the bucket name and ARN directly from the created resource.',
          {
            o1: B('s3_bucket_name', 34, 84, 'ok', 'my-unique-...', 22),
            o2: B('s3_bucket_arn', 68, 84, 'ok', 'arn:aws:s3:::...', 22),
          },
          { edges: [['code', 'o1', 'exports', 'ok'], ['code', 'o2', 'exports', 'ok']] }
        ),
        S(
          'Both outputs are saved in state and printed cleanly in your terminal.',
          {
            of: { tone: 'ok' },
          }
        ),
      ],
      m: {
        h: 580,
        def: {
          of: g(50, 12, 48),
          code: g(50, 46, 92),
          o1: g(26, 82, 42),
          o2: g(74, 82, 42),
        },
        edges: {
          1: [['of', 'code', 'defines']],
          2: [['code', 'o1', '', 'ok'], ['code', 'o2', '', 'ok']],
        },
      },
    },

    // 07.8 Initialize Terraform
    {
      id: '07.8',
      title: 'Initialize Terraform',
      steps: [
        S(
          'Your project directory now contains provider.tf, variables.tf, main.tf, outputs.tf and terraform.tfvars.',
          {
            pj: B('terraform-s3-project/', 20, 48, 'soft', '5 config files', 22),
            reg: B('Terraform Registry', 80, 28, 'soft', 'hashicorp/aws', 22),
          }
        ),
        S(
          'Run terraform init so Terraform reads required_providers from provider.tf.',
          {
            tf: B('terraform init', 50, 48, 'brand', 'initializing...', 20),
          },
          {
            edges: [['pj', 'tf', 'reads provider.tf'], ['reg', 'tf', 'fetches plugin', 'dash']],
            term: ['$ terraform init', 'Initializing provider plugins...'],
          }
        ),
        S(
          'Terraform downloads hashicorp/aws into .terraform/ and records exact versions in .terraform.lock.hcl.',
          {
            dot: F('.terraform/', 50, 82, 'ok', 'AWS plugin cached', 16),
            lck: F('.terraform.lock.hcl', 80, 74, 'soft', 'pinned version', 18),
          },
          {
            edges: [['tf', 'dot', 'installs', 'ok'], ['tf', 'lck', 'locks', 'ok']],
            term: ['+ Installed hashicorp/aws v5.x'],
          }
        ),
        S(
          'Initialization succeeds—the project is ready for validation and planning.',
          {
            tf: { tone: 'ok', sub: 'initialized!' },
          },
          { term: ['+ Terraform has been successfully initialized!'] }
        ),
      ],
      m: {
        h: 560,
        def: {
          pj: g(26, 14, 44),
          reg: g(74, 14, 44),
          tf: g(50, 46, 54),
          dot: g(26, 80, 42),
          lck: g(74, 80, 44),
        },
        edges: {
          1: [['pj', 'tf', 'reads'], ['reg', 'tf', 'downloads', 'dash']],
          2: [['tf', 'dot', 'caches', 'ok'], ['tf', 'lck', 'locks', 'ok']],
        },
      },
    },

    // 07.9 Validate Configuration
    {
      id: '07.9',
      title: 'Validate Configuration',
      steps: [
        S(
          'Before planning infrastructure, format and validate your .tf files locally.',
          {
            tf: B('.tf Configuration Files', 20, 48, 'soft', 'provider · vars · main · outputs', 24),
          }
        ),
        S(
          'Run terraform fmt to enforce canonical HCL indentation and spacing across files.',
          {
            fmt: B('terraform fmt', 54, 30, 'brand', 'formats HCL style', 22),
          },
          {
            edges: [['tf', 'fmt', 'formats', 'ok']],
            term: ['$ terraform fmt', 'main.tf', 'provider.tf'],
          }
        ),
        S(
          'Run terraform validate to verify HCL syntax, variable types and resource attribute references.',
          {
            fmt: { tone: 'ok' },
            val: B('terraform validate', 54, 70, 'brand', 'checks syntax & refs', 22),
          },
          {
            edges: [['tf', 'fmt', '', 'ok'], ['tf', 'val', 'validates']],
            term: ['$ terraform validate'],
          }
        ),
        S(
          'Terraform confirms the configuration is syntactically valid and internally consistent.',
          {
            val: { tone: 'ok' },
            ok: B('Valid Configuration', 86, 50, 'ok', 'ready for plan', 20),
          },
          {
            edges: [['tf', 'val', '', 'ok'], ['val', 'ok', 'passed', 'ok']],
            term: ['+ Success! The configuration is valid.'],
          }
        ),
      ],
      m: {
        h: 560,
        def: {
          tf: g(50, 14, 64),
          fmt: g(50, 40, 56),
          val: g(50, 64, 58),
          ok: g(50, 88, 60),
        },
        edges: {
          1: [['tf', 'fmt', 'formats', 'ok']],
          2: [['tf', 'fmt', '', 'ok'], ['tf', 'val', 'checks']],
          3: [['tf', 'val', '', 'ok'], ['val', 'ok', 'passed', 'ok']],
        },
      },
    },

    // 07.10 Review the Execution Plan
    {
      id: '07.10',
      title: 'Review the Execution Plan',
      steps: [
        S(
          'Run terraform plan to preview infrastructure changes without modifying AWS yet.',
          {
            cfg: F('*.tf + .tfvars', 16, 28, 'soft', 'desired bucket', 16),
            st: V('State (empty)', 16, 72, 'dim', '0 resources', 16),
            eng: B('terraform plan', 44, 50, 'brand', 'computes diff', 18),
          },
          {
            edges: [['cfg', 'eng', 'desired'], ['st', 'eng', 'current']],
            term: ['$ terraform plan'],
          }
        ),
        S(
          'Terraform evaluates var.bucket_name and resource tags for aws_s3_bucket.demo.',
          {
            eng: { glow: true, sub: 'resolving variables' },
          }
        ),
        S(
          'The plan shows "+ create" for aws_s3_bucket.demo: 1 to add, 0 to change, 0 to destroy.',
          {
            eng: { glow: false },
            pln: K('Execution Plan', ['+ resource "aws_s3_bucket" "demo" {', '  + bucket = "my-unique-terraform-demo-bucket"', '  + arn    = (known after apply)', '}', 'Plan: 1 to add, 0 to change, 0 to destroy.'], 79, 50, 34),
          },
          {
            edges: [['cfg', 'eng'], ['st', 'eng'], ['eng', 'pln', '+1 to add', 'ok']],
            term: ['+ aws_s3_bucket.demo will be created', '+ Plan: 1 to add, 0 to change, 0 to destroy.'],
          }
        ),
        S(
          'Always review the execution plan before running terraform apply.',
          {
            pln: { glow: true },
            eng: { tone: 'ok', sub: 'safe dry-run complete' },
          }
        ),
      ],
      m: {
        h: 580,
        def: {
          cfg: g(26, 14, 42),
          st: g(74, 14, 42),
          eng: g(50, 42, 54),
          pln: g(50, 78, 94),
        },
        edges: {
          0: [['cfg', 'eng', 'desired'], ['st', 'eng', 'current']],
          2: [['cfg', 'eng'], ['st', 'eng'], ['eng', 'pln', '+1 to add', 'ok']],
        },
      },
    },

    // 07.11 Deploy Infrastructure
    {
      id: '07.11',
      title: 'Deploy Infrastructure',
      steps: [
        S(
          'Run terraform apply—Terraform displays the plan and waits for your explicit confirmation.',
          {
            tf: B('terraform apply', 20, 48, 'brand', 'Enter a value: yes', 22),
          },
          { term: ['$ terraform apply', 'Do you want to perform these actions?', 'Enter a value: yes'] }
        ),
        S(
          'After you confirm yes, the AWS provider sends the CreateBucket request to AWS S3 in ap-south-1.',
          {
            prv: B('AWS Provider', 52, 48, 'soft', 'CreateBucket API', 20),
          },
          { edges: [['tf', 'prv', 'confirmed', 'ok']] }
        ),
        S(
          'AWS provisions my-unique-terraform-demo-bucket with your Learning tags.',
          {
            s3: V('S3 Bucket Created', 84, 30, 'ok', 'my-unique-...', 20),
          },
          {
            edges: [['tf', 'prv', '', 'ok'], ['prv', 's3', 'creates', 'ok']],
            term: ['+ aws_s3_bucket.demo: Creation complete'],
          }
        ),
        S(
          'Terraform writes the new bucket to terraform.tfstate and prints Apply complete! Resources: 1 added.',
          {
            st: F('terraform.tfstate', 84, 74, 'ok', '1 resource tracked', 18),
            tf: { tone: 'ok', sub: '1 added, 0 changed' },
          },
          {
            edges: [['tf', 'prv', '', 'ok'], ['prv', 's3', '', 'ok'], ['tf', 'st', 'updates state', 'ok']],
            term: ['+ Apply complete! Resources: 1 added, 0 changed, 0 destroyed.'],
          }
        ),
      ],
      m: {
        h: 580,
        def: {
          tf: g(50, 14, 58),
          prv: g(50, 44, 54),
          s3: g(26, 78, 42),
          st: g(74, 78, 42),
        },
        edges: {
          1: [['tf', 'prv', 'yes', 'ok']],
          2: [['tf', 'prv', '', 'ok'], ['prv', 's3', 'creates', 'ok']],
          3: [['tf', 'prv', '', 'ok'], ['prv', 's3', '', 'ok'], ['tf', 'st', 'writes', 'ok']],
        },
      },
    },

    // 07.12 Verify the Deployment
    {
      id: '07.12',
      title: 'Verify the Deployment',
      steps: [
        S(
          'Verify your deployment first with terraform output to inspect the exported bucket name and ARN.',
          {
            st: V('terraform.tfstate', 18, 48, 'soft', 'stores outputs', 18),
            out: B('terraform output', 52, 28, 'brand', 'reads state outputs', 22),
          },
          {
            edges: [['st', 'out', 'reads', 'ok']],
            term: ['$ terraform output', 's3_bucket_arn = "arn:aws:s3:::my-unique-..."', 's3_bucket_name = "my-unique-..."'],
          }
        ),
        S(
          'Both s3_bucket_name and s3_bucket_arn match the created bucket.',
          {
            out: { tone: 'ok' },
          }
        ),
        S(
          'Next, verify directly against AWS using the AWS CLI command aws s3 ls.',
          {
            cli: B('aws s3 ls', 52, 72, 'brand', 'queries AWS directly', 22),
            aws: V('AWS S3 Service', 84, 50, 'ok', 'live bucket found!', 20),
          },
          {
            edges: [['st', 'out', '', 'ok'], ['cli', 'aws', 'lists buckets', 'ok']],
            term: ['$ aws s3 ls', '+ 2026-12-09 my-unique-terraform-demo-bucket'],
          }
        ),
        S(
          'Both Terraform outputs and the AWS CLI confirm your bucket is live.',
          {
            cli: { tone: 'ok' },
          },
          { edges: [['st', 'out', '', 'ok'], ['out', 'aws', 'matches', 'ok'], ['cli', 'aws', 'confirmed', 'ok']] }
        ),
      ],
      m: {
        h: 580,
        def: {
          st: g(50, 14, 54),
          out: g(26, 46, 42),
          cli: g(74, 46, 42),
          aws: g(50, 82, 58),
        },
        edges: {
          0: [['st', 'out', 'reads', 'ok']],
          2: [['st', 'out', '', 'ok'], ['cli', 'aws', 'queries', 'ok']],
          3: [['st', 'out', '', 'ok'], ['out', 'aws', 'matches', 'ok'], ['cli', 'aws', 'verified', 'ok']],
        },
      },
    },

    // 07.13 Understand the Terraform State
    {
      id: '07.13',
      title: 'Understand the Terraform State',
      steps: [
        S(
          'After deployment, terraform.tfstate tracks aws_s3_bucket.demo and all its live AWS attributes.',
          {
            st: V('terraform.tfstate', 20, 48, 'brand', '1 managed resource', 20),
          }
        ),
        S(
          'Run terraform state list to view every resource address tracked in state.',
          {
            lst: B('terraform state list', 56, 28, 'brand', 'aws_s3_bucket.demo', 24),
          },
          {
            edges: [['st', 'lst', 'lists', 'ok']],
            term: ['$ terraform state list', 'aws_s3_bucket.demo'],
          }
        ),
        S(
          'Run terraform state show aws_s3_bucket.demo to inspect the bucket’s ARN, ID, region and tags.',
          {
            lst: { tone: 'ok' },
            shw: K('state show output', ['# aws_s3_bucket.demo:', 'arn    = "arn:aws:s3:::my-unique-..."', 'bucket = "my-unique-terraform-demo-bucket"', 'tags   = { ManagedBy = "Terraform" }'], 68, 72, 46),
          },
          {
            edges: [['st', 'lst', '', 'ok'], ['st', 'shw', 'inspects', 'ok']],
            term: ['$ terraform state show aws_s3_bucket.demo'],
          }
        ),
        S(
          'Terraform now maintains an exact record of the bucket for future updates or destruction.',
          {
            st: { tone: 'ok', glow: true },
          }
        ),
      ],
      m: {
        h: 580,
        def: {
          st: g(50, 14, 54),
          lst: g(50, 42, 62),
          shw: g(50, 78, 94),
        },
        edges: {
          1: [['st', 'lst', 'lists', 'ok']],
          2: [['st', 'lst', '', 'ok'], ['st', 'shw', 'inspects', 'ok']],
        },
      },
    },

    // 07.14 Destroy Infrastructure
    {
      id: '07.14',
      title: 'Destroy Infrastructure',
      steps: [
        S(
          'When your learning exercise is complete, run terraform destroy to remove the managed S3 bucket.',
          {
            tf: B('terraform destroy', 20, 48, 'warn', 'plans -1 to destroy', 22),
            s3: V('my-unique-bucket', 56, 30, 'ok', 'currently live', 20),
            st: F('terraform.tfstate', 56, 72, 'soft', 'tracks demo bucket', 18),
          },
          {
            edges: [['tf', 's3', 'plans - destroy', 'warn'], ['st', 'tf', 'reads']],
            term: ['$ terraform destroy', '- aws_s3_bucket.demo will be destroyed', 'Plan: 0 to add, 0 to change, 1 to destroy.'],
          }
        ),
        S(
          'Warning: Never run terraform destroy against shared or production infrastructure without verifying impact!',
          {
            warn: B('Safety Check', 84, 48, 'bad', 'confirm yes only for lab!', 22),
          },
          { term: ['Enter a value: yes'] }
        ),
        S(
          'After confirmation, Terraform instructs AWS to delete the learning S3 bucket.',
          {
            s3: { tone: 'bad', sub: 'deleting...' },
          },
          {
            edges: [['tf', 's3', 'deletes', 'warn']],
            term: ['! aws_s3_bucket.demo: Destroying...'],
          }
        ),
        S(
          'The bucket is removed from AWS and terraform.tfstate is cleared cleanly (1 destroyed).',
          {
            s3: { tone: 'dim', sub: 'deleted from AWS' },
            st: { tone: 'ok', sub: '0 resources remaining' },
            tf: { tone: 'ok', sub: 'Destroy complete!' },
            warn: { tone: 'ok', text: 'Clean Up Complete', sub: 'no stray AWS charges' },
          },
          {
            edges: [['tf', 'st', 'cleared', 'ok']],
            term: ['+ Destroy complete! Resources: 1 destroyed.'],
          }
        ),
      ],
      m: {
        h: 600,
        def: {
          tf: g(50, 14, 58),
          s3: g(26, 46, 42),
          st: g(74, 46, 42),
          warn: g(50, 82, 68),
        },
        edges: {
          0: [['tf', 's3', '- destroy', 'warn'], ['st', 'tf', 'reads']],
          2: [['tf', 's3', 'deletes', 'warn']],
          3: [['tf', 'st', 'cleared', 'ok']],
        },
      },
    },
  ],
};
