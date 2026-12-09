const { Z, F, B, P, C, V, L, N, K, S, chain, g } = require('./lib');

module.exports = {
  id: '06',
  title: 'Terraform Modules, Workspaces and Best Practices',
  subs: [
    // 06.1 What Are Terraform Modules?
    {
      id: '06.1',
      title: 'What Are Terraform Modules?',
      steps: [
        S(
          'Without modules, teams copy-paste the same VPC configuration across every application, inviting drift.',
          {
            a1: B('App A VPC', 20, 24, 'warn', 'copied HCL', 18),
            a2: B('App B VPC', 20, 50, 'warn', 'copied HCL', 18),
            a3: B('App C VPC', 20, 76, 'warn', 'copied HCL', 18),
          }
        ),
        S(
          'A Terraform module groups related .tf files together into one reusable infrastructure package.',
          {
            mod: B('VPC Module', 54, 50, 'brand', 'main · vars · outputs', 24),
          }
        ),
        S(
          'Applications call the shared VPC module with different inputs instead of duplicating resource blocks.',
          {
            a1: { x: 84, y: 22, tone: 'soft', sub: 'calls VPC module' },
            a2: { x: 84, y: 50, tone: 'soft', sub: 'calls VPC module' },
            a3: { x: 84, y: 78, tone: 'soft', sub: 'calls VPC module' },
          },
          { edges: [['mod', 'a1', 'reused'], ['mod', 'a2', 'reused'], ['mod', 'a3', 'reused']] }
        ),
        S(
          'Every application receives standardized, maintainable infrastructure from a single source of truth.',
          {
            mod: { tone: 'ok' },
            a1: { tone: 'ok', sub: 'standardized VPC' },
            a2: { tone: 'ok', sub: 'standardized VPC' },
            a3: { tone: 'ok', sub: 'standardized VPC' },
          },
          { edges: [['mod', 'a1', '', 'ok'], ['mod', 'a2', '', 'ok'], ['mod', 'a3', '', 'ok']] }
        ),
      ],
      m: {
        h: 580,
        def: {
          a1: g(22, 16, 28),
          a2: g(50, 16, 28),
          a3: g(78, 16, 28),
          mod: g(50, 48, 62),
        },
        ov: {
          2: { a1: { x: 20, y: 82, w: 28 }, a2: { x: 50, y: 82, w: 28 }, a3: { x: 80, y: 82, w: 28 } },
        },
        edges: {
          2: [['mod', 'a1'], ['mod', 'a2'], ['mod', 'a3']],
          3: [['mod', 'a1', '', 'ok'], ['mod', 'a2', '', 'ok'], ['mod', 'a3', '', 'ok']],
        },
      },
    },

    // 06.2 Root and Child Modules
    {
      id: '06.2',
      title: 'Root and Child Modules',
      steps: [
        S(
          'The Root Module is the main directory (terraform-project/) where you execute Terraform CLI commands.',
          {
            rz: Z('Root Module · terraform-project/', 32, 50, 44, 78, 'soft'),
            rm: F('main.tf', 18, 38, 'brand', 'root config', 12),
            rv: F('variables.tf', 32, 64, 'soft', 'root vars', 13),
            ro: F('outputs.tf', 46, 38, 'soft', 'root outputs', 13),
          }
        ),
        S(
          'A Child Module lives inside a subfolder (such as modules/s3/) with its own main.tf, variables.tf and outputs.tf.',
          {
            cz: Z('Child Module · modules/s3/', 78, 50, 38, 78, 'brand'),
            cm: F('main.tf', 68, 38, 'brand', 's3 resource', 12),
            cv: F('variables.tf', 78, 64, 'soft', 'module inputs', 13),
            co: F('outputs.tf', 88, 38, 'soft', 'module outputs', 13),
          }
        ),
        S(
          'Root main.tf calls the child module using a module block pointing to source = "./modules/s3".',
          {
            rm: { glow: true },
          },
          { edges: [['rm', 'cz', 'source = ./modules/s3', 'dash']] }
        ),
        S(
          'Running Terraform in the root directory automatically composes and manages the child module resources.',
          {
            rm: { glow: false, tone: 'ok' },
            cm: { tone: 'ok' },
          },
          { edges: [['rm', 'cz', 'invokes', 'ok']] }
        ),
      ],
      m: {
        h: 600,
        def: {
          rz: g(50, 24, 92, 42),
          rm: g(22, 22, 26),
          rv: g(50, 32, 28),
          ro: g(78, 22, 26),
          cz: g(50, 74, 92, 42),
          cm: g(22, 72, 26),
          cv: g(50, 82, 28),
          co: g(78, 72, 26),
        },
        edges: {
          2: [['rm', 'cz', './modules/s3', 'dash']],
          3: [['rm', 'cz', 'invokes', 'ok']],
        },
      },
    },

    // 06.3 Creating a Module
    {
      id: '06.3',
      title: 'Creating a Module',
      steps: [
        S(
          'Inside modules/s3/, variables.tf declares bucket_name and main.tf creates aws_s3_bucket.this using var.bucket_name.',
          {
            cm: K('modules/s3/main.tf + variables.tf', ['variable "bucket_name" { type = string }', 'resource "aws_s3_bucket" "this" {', '  bucket = var.bucket_name', '}'], 74, 34, 44),
          }
        ),
        S(
          'The root module calls the child module and passes bucket_name = "my-terraform-demo-bucket" as an input.',
          {
            rt: K('root main.tf', ['module "storage" {', '  source      = "./modules/s3"', '  bucket_name = "my-terraform-demo-bucket"', '}'], 26, 48, 42),
          },
          { edges: [['rt', 'cm', 'bucket_name', 'ok']] }
        ),
        S(
          'Terraform provisions the S3 bucket inside the child module.',
          {
            s3: V('aws_s3_bucket.this', 74, 76, 'ok', 'created in AWS', 24),
          },
          { edges: [['rt', 'cm', 'inputs'], ['cm', 's3', 'creates', 'ok']] }
        ),
        S(
          'modules/s3/outputs.tf exports bucket_id so the root module can read module.storage.bucket_id.',
          {
            out: B('output "bucket_id"', 26, 82, 'soft', 'module.storage.bucket_id', 28),
          },
          { edges: [['rt', 'cm', 'inputs'], ['cm', 's3', 'creates', 'ok'], ['s3', 'out', 'returns ID', 'ok']] }
        ),
      ],
      m: {
        h: 600,
        def: {
          cm: g(50, 44, 92),
          rt: g(50, 16, 92),
          s3: g(50, 70, 56),
          out: g(50, 90, 68),
        },
        ov: {
          0: { cm: { x: 50, y: 20 } },
          1: { cm: { x: 50, y: 44 } },
        },
        edges: {
          1: [['rt', 'cm', 'bucket_name', 'ok']],
          2: [['rt', 'cm', 'inputs'], ['cm', 's3', 'creates', 'ok']],
          3: [['rt', 'cm', 'inputs'], ['cm', 's3', 'creates', 'ok'], ['s3', 'out', 'bucket_id', 'ok']],
        },
      },
    },

    // 06.4 What Are Terraform Workspaces?
    {
      id: '06.4',
      title: 'What Are Terraform Workspaces?',
      steps: [
        S(
          'Workspaces let one Terraform configuration maintain multiple separate state instances.',
          {
            cfg: F('main.tf', 18, 48, 'brand', 'single codebase', 15),
            def: V('default state', 56, 30, 'soft', 'default workspace', 20),
          },
          { edges: [['cfg', 'def', 'uses']] }
        ),
        S(
          'Run terraform workspace new development to create an isolated state for the development workspace.',
          {
            dev: V('development state', 56, 70, 'brand', 'new workspace', 22),
          },
          {
            edges: [['cfg', 'def'], ['cfg', 'dev', 'switched', 'ok']],
            term: ['$ terraform workspace new development', '+ Created and switched to workspace "development"!'],
          }
        ),
        S(
          'Use terraform workspace list, select and show to inspect or switch between active workspaces.',
          {
            def: { tone: 'dim' },
            dev: { tone: 'ok', glow: true },
          },
          {
            term: ['$ terraform workspace list', '  default', '* development', '$ terraform workspace show', 'development'],
          }
        ),
        S(
          'Workspaces separate state, though complex production setups often use separate directories or backends for full isolation.',
          {
            dev: { glow: false },
            note: B('Production Tip', 86, 50, 'warn', 'separate backends for prod', 20),
          },
          { edges: [['cfg', 'def'], ['cfg', 'dev', 'active', 'ok'], ['dev', 'note', 'consider', 'dash']] }
        ),
      ],
      m: {
        h: 580,
        def: {
          cfg: g(50, 14, 44),
          def: g(26, 48, 42),
          dev: g(74, 48, 42),
          note: g(50, 82, 66),
        },
        edges: {
          0: [['cfg', 'def', 'uses']],
          1: [['cfg', 'def'], ['cfg', 'dev', 'switched', 'ok']],
          3: [['cfg', 'def'], ['cfg', 'dev', 'active', 'ok'], ['dev', 'note', 'prod tip', 'dash']],
        },
      },
    },

    // 06.5 Lifecycle Rules
    {
      id: '06.5',
      title: 'Lifecycle Rules',
      steps: [
        S(
          'Lifecycle rules inside a resource block control how Terraform creates, updates or destroys that resource.',
          {
            cfg: K('main.tf', ['resource "aws_s3_bucket" "example" {', '  bucket = "my-terraform-demo-bucket"', '  lifecycle { prevent_destroy = true }', '}'], 32, 34, 46),
            s3: V('S3 Bucket', 78, 34, 'ok', 'protected', 18),
          },
          { edges: [['cfg', 's3', 'protects', 'ok']] }
        ),
        S(
          'With prevent_destroy = true, Terraform refuses to destroy the bucket while the rule stays in configuration.',
          {
            s3: { tone: 'brand', glow: true },
          },
          {
            term: ['$ terraform destroy', '! Error: Instance cannot be destroyed (prevent_destroy)'],
          }
        ),
        S(
          'create_before_destroy provisions the replacement resource first before deleting the old one.',
          {
            s3: { glow: false },
            cbd: B('create_before_destroy', 32, 76, 'soft', 'new created -> old deleted', 30),
          }
        ),
        S(
          'ignore_changes tells Terraform to ignore changes to specified attributes during planning.',
          {
            ign: B('ignore_changes', 76, 76, 'soft', 'skips listed attrs', 26),
          }
        ),
      ],
      m: {
        h: 580,
        def: {
          cfg: g(50, 18, 92),
          s3: g(50, 48, 50),
          cbd: g(50, 70, 68),
          ign: g(50, 88, 62),
        },
        edges: {
          0: [['cfg', 's3', 'protects', 'ok']],
        },
      },
    },

    // 06.6 Terraform Best Practices
    {
      id: '06.6',
      title: 'Terraform Best Practices',
      steps: [
        S(
          'Organize code with reusable modules, variables instead of hardcoded values, and pinned provider versions.',
          {
            p1: B('Modular & Parameterized', 24, 28, 'brand', 'modules · vars · ~> 5.0', 28),
          }
        ),
        S(
          'Store .tf files in Git, and NEVER commit credentials or sensitive .tfvars files.',
          {
            p2: B('Git & Secret Hygiene', 76, 28, 'soft', 'commit .tf · ignore secrets', 28),
            sec: P('No hardcoded keys!', 76, 56, 'bad'),
          },
          { edges: [['p1', 'p2']] }
        ),
        S(
          'Always review terraform plan before applying changes, and protect remote state with encryption and locking.',
          {
            p3: B('Plan Before Apply', 24, 76, 'warn', 'review every diff', 28),
            p4: B('Protected Remote State', 76, 76, 'ok', 'encrypted · locked · backed up', 28),
          },
          { edges: [['p1', 'p3'], ['p2', 'p4', '', 'ok'], ['p3', 'p4', 'safe apply', 'ok']] }
        ),
        S(
          'Follow the principle of least privilege for cloud IAM permissions across all Terraform workflows.',
          {
            p1: { tone: 'ok' },
            p2: { tone: 'ok' },
            p3: { tone: 'ok' },
            sec: { tone: 'ok', text: 'Least-Privilege IAM' },
          }
        ),
      ],
      m: {
        h: 580,
        def: {
          p1: g(50, 14, 72),
          p2: g(50, 34, 72),
          sec: g(50, 52),
          p3: g(50, 70, 68),
          p4: g(50, 88, 72),
        },
        edges: {
          1: [['p1', 'p2']],
          2: [['p3', 'p4', 'safe apply', 'ok']],
        },
      },
    },
  ],
};
