const { Z, F, B, P, C, V, L, N, K, S, chain, g } = require('./lib');

module.exports = {
  id: '02',
  title: 'Terraform Installation, Providers and Workflow',
  subs: [
    // 02.1 Installing Terraform
    {
      id: '02.1',
      title: 'Installing Terraform',
      steps: [
        S(
          'Terraform is distributed as a single CLI binary for Windows, macOS and Linux.',
          {
            win: P('Windows', 22, 24, 'soft'),
            mac: P('macOS', 50, 24, 'soft'),
            lnx: P('Linux', 78, 24, 'soft'),
            bin: B('terraform binary', 50, 62, 'brand', 'single executable', 24),
          },
          { edges: [['win', 'bin'], ['mac', 'bin'], ['lnx', 'bin']] }
        ),
        S(
          'Once installed on your system PATH, the terraform CLI is available from any terminal.',
          {
            ws: Z('Local Workstation', 50, 64, 52, 50, 'soft'),
            bin: { text: 'terraform CLI', sub: 'ready in PATH', glow: true },
          }
        ),
        S(
          'Run terraform version to verify the installation and inspect the installed version.',
          {
            ok: B('Verified', 82, 62, 'ok', 'CLI installed', 18),
          },
          {
            edges: [['bin', 'ok', 'verified', 'ok']],
            term: ['$ terraform version', '+ Terraform v1.9.8', 'on linux_amd64'],
          }
        ),
      ],
      m: {
        h: 520,
        def: {
          win: g(20, 14),
          mac: g(50, 14),
          lnx: g(80, 14),
          ws: g(50, 56, 88, 52),
          bin: g(50, 48, 56),
          ok: g(50, 74, 48),
        },
        edges: {
          0: [['win', 'bin'], ['mac', 'bin'], ['lnx', 'bin']],
          2: [['bin', 'ok', 'verified', 'ok']],
        },
      },
    },

    // 02.2 Understanding Terraform Providers
    {
      id: '02.2',
      title: 'Understanding Terraform Providers',
      steps: [
        S(
          'A provider is a plugin that translates Terraform configurations into API calls for an external platform.',
          {
            tf: B('Terraform Core', 18, 50, 'brand', 'reads .tf files', 20),
            aws: B('AWS Provider', 50, 22, 'soft', 'manages AWS', 20),
            az: B('Azure Provider', 50, 50, 'soft', 'manages Azure', 20),
            k8s: B('Kubernetes Provider', 50, 78, 'soft', 'manages K8s', 22),
          },
          { edges: [['tf', 'aws'], ['tf', 'az'], ['tf', 'k8s']] }
        ),
        S(
          'In provider.tf, declare required_providers with source and version, plus the provider region.',
          {
            az: null,
            k8s: null,
            tf: { x: 16, y: 26 },
            aws: { x: 16, y: 74, tone: 'brand' },
            cfg: K('provider.tf', ['terraform {', '  required_providers {', '    aws = { source = "hashicorp/aws", version = "~> 5.0" }', '  }', '}', 'provider "aws" { region = "ap-south-1" }'], 58, 50, 46),
          },
          { edges: [['tf', 'aws', 'uses']] }
        ),
        S(
          'Running terraform init downloads the hashicorp/aws provider plugin from the Terraform Registry.',
          {
            cfg: { x: 52, y: 50, w: 40 },
            reg: B('Terraform Registry', 86, 26, 'soft', 'hashicorp/aws', 20),
            aws: { x: 86, y: 74, sub: 'cached in .terraform/' },
          },
          {
            edges: [['reg', 'aws', 'downloads', 'dash'], ['tf', 'aws', 'loads', 'ok']],
            term: ['$ terraform init', '+ Installing hashicorp/aws v5.x...'],
          }
        ),
        S(
          'The AWS provider now connects Terraform directly to AWS in the ap-south-1 (Mumbai) region.',
          {
            api: B('AWS API (ap-south-1)', 86, 50, 'ok', 'Mumbai region', 22),
            reg: null,
            aws: { x: 52, y: 82 },
            cfg: { y: 34 },
          },
          { edges: [['tf', 'cfg', 'reads'], ['cfg', 'aws'], ['aws', 'api', 'HTTPS API', 'ok']] }
        ),
      ],
      m: {
        h: 600,
        def: {
          tf: g(50, 12, 52),
          aws: g(50, 34, 52),
          az: g(50, 54, 52),
          k8s: g(50, 74, 56),
          cfg: g(50, 42, 92),
          reg: g(26, 74, 42),
          api: g(50, 86, 60),
        },
        ov: {
          1: { tf: { x: 50, y: 12 }, aws: { x: 50, y: 74, tone: 'brand' } },
          2: { cfg: { x: 50, y: 38, w: 92 }, reg: { x: 26, y: 74, w: 42 }, aws: { x: 74, y: 74, w: 42 } },
          3: { cfg: { x: 50, y: 34, w: 92 }, aws: { x: 50, y: 64, w: 52 }, api: { x: 50, y: 86, w: 60 } },
        },
        edges: {
          1: [['tf', 'cfg', 'reads']],
          2: [['reg', 'aws', 'pulls', 'dash'], ['tf', 'cfg', 'reads']],
          3: [['tf', 'cfg'], ['cfg', 'aws'], ['aws', 'api', 'API', 'ok']],
        },
      },
    },

    // 02.3 Configuring AWS Credentials
    {
      id: '02.3',
      title: 'Configuring AWS Credentials',
      steps: [
        S(
          'Never hardcode AWS Access Keys or Secret Keys inside .tf files—that leaks credentials in Git!',
          {
            bad: K('provider.tf (UNSAFE)', ['provider "aws" {', '  access_key = "AKIA..."  # DO NOT DO THIS', '  secret_key = "wJal..."  # SECURITY RISK', '}'], 50, 44, 48),
            warn: P('Secrets exposed if committed!', 50, 82, 'bad'),
          }
        ),
        S(
          'Instead, configure credentials securely outside your code using the AWS CLI command aws configure.',
          {
            bad: null,
            warn: null,
            cli: B('AWS CLI', 20, 48, 'brand', 'aws configure', 20),
            cred: F('~/.aws/credentials', 54, 48, 'soft', 'Key ID · Secret · ap-south-1', 22),
          },
          {
            edges: [['cli', 'cred', 'stores locally', 'ok']],
            term: ['$ aws configure', 'AWS Access Key ID: ****', 'Default region: ap-south-1'],
          }
        ),
        S(
          'Verify which AWS IAM identity your terminal is using with aws sts get-caller-identity.',
          {
            sts: B('AWS STS Identity', 84, 48, 'ok', 'Account · IAM ARN', 20),
          },
          {
            edges: [['cli', 'cred', 'stores'], ['cred', 'sts', 'verifies', 'ok']],
            term: ['$ aws sts get-caller-identity', '+ "Account": "123456789012"'],
          }
        ),
        S(
          'Terraform automatically reads ~/.aws/credentials when running plan or apply, keeping .tf code clean.',
          {
            tf: B('Terraform AWS Provider', 20, 80, 'brand', 'reads env / profile', 24),
          },
          { edges: [['tf', 'cred', 'reads keys', 'ok'], ['cred', 'sts', 'authenticates', 'ok']] }
        ),
      ],
      m: {
        h: 560,
        def: {
          bad: g(50, 32, 92),
          warn: g(50, 62),
          cli: g(50, 14, 52),
          cred: g(50, 42, 62),
          sts: g(50, 70, 56),
          tf: g(50, 88, 64),
        },
        ov: {
          3: { sts: { x: 50, y: 66 }, tf: { x: 50, y: 88 } },
        },
        edges: {
          1: [['cli', 'cred', 'writes', 'ok']],
          2: [['cli', 'cred'], ['cred', 'sts', 'verifies', 'ok']],
          3: [['tf', 'cred', 'reads', 'ok'], ['cred', 'sts', 'auth', 'ok']],
        },
      },
    },

    // 02.4 Understanding the Terraform Workflow
    {
      id: '02.4',
      title: 'Understanding the Terraform Workflow',
      steps: [
        S(
          'Step 1 (terraform init): Initializes the working directory and downloads required provider plugins.',
          {
            s1: B('1. init', 12, 34, 'brand', 'download providers', 15),
          },
          { term: ['$ terraform init', '+ Provider plugins installed'] }
        ),
        S(
          'Step 2 (terraform fmt): Automatically formats .tf files to standard Terraform style.',
          {
            s1: { tone: 'ok' },
            s2: B('2. fmt', 31, 34, 'brand', 'format HCL', 15),
          },
          {
            edges: [['s1', 's2', '', 'ok']],
            term: ['$ terraform fmt', 'main.tf'],
          }
        ),
        S(
          'Step 3 (terraform validate): Checks syntax and internal consistency of the configuration.',
          {
            s2: { tone: 'ok' },
            s3: B('3. validate', 50, 34, 'brand', 'check syntax', 15),
          },
          {
            edges: [['s1', 's2', '', 'ok'], ['s2', 's3', '', 'ok']],
            term: ['$ terraform validate', '+ Success! Configuration valid.'],
          }
        ),
        S(
          'Step 4 (terraform plan): Previews the exact infrastructure changes Terraform intends to make.',
          {
            s3: { tone: 'ok' },
            s4: B('4. plan', 69, 34, 'warn', 'preview changes', 15),
          },
          {
            edges: [['s1', 's2', '', 'ok'], ['s2', 's3', '', 'ok'], ['s3', 's4', '', 'ok']],
            term: ['$ terraform plan', '+ Plan: 1 to add, 0 to change'],
          }
        ),
        S(
          'Step 5 (terraform apply): Applies the execution plan after confirmation to create or update cloud resources.',
          {
            s4: { tone: 'ok' },
            s5: B('5. apply', 88, 34, 'ok', 'create infra', 15),
            inf: V('Cloud Resources', 88, 74, 'ok', 'provisioned', 16),
          },
          {
            edges: [['s1', 's2', '', 'ok'], ['s2', 's3', '', 'ok'], ['s3', 's4', '', 'ok'], ['s4', 's5', '', 'ok'], ['s5', 'inf', 'provisions', 'ok']],
            term: ['$ terraform apply', '+ Apply complete!'],
          }
        ),
        S(
          'Step 6 (terraform destroy): Tears down all managed infrastructure cleanly after confirmation.',
          {
            s6: B('6. destroy', 50, 74, 'bad', 'tear down infra', 18),
            inf: { tone: 'dim', sub: 'destroyed' },
          },
          {
            edges: [['s5', 's6', 'cleanup', 'warn'], ['s6', 'inf', 'destroys', 'warn']],
            term: ['$ terraform destroy', '! Destroy complete!'],
          }
        ),
      ],
      m: {
        h: 600,
        def: {
          s1: g(26, 12, 42),
          s2: g(74, 12, 42),
          s3: g(26, 36, 42),
          s4: g(74, 36, 42),
          s5: g(26, 60, 42),
          inf: g(74, 60, 42),
          s6: g(50, 84, 52),
        },
        edges: {
          1: [['s1', 's2', '', 'ok']],
          2: [['s1', 's2', '', 'ok'], ['s2', 's3', '', 'ok']],
          3: [['s1', 's2', '', 'ok'], ['s2', 's3', '', 'ok'], ['s3', 's4', '', 'ok']],
          4: [['s1', 's2', '', 'ok'], ['s2', 's3', '', 'ok'], ['s3', 's4', '', 'ok'], ['s4', 's5', '', 'ok'], ['s5', 'inf', '', 'ok']],
          5: [['s5', 's6', 'cleanup', 'warn'], ['s6', 'inf', 'destroys', 'warn']],
        },
      },
    },

    // 02.5 Understanding the Terraform Project Structure
    {
      id: '02.5',
      title: 'Understanding the Terraform Project Structure',
      steps: [
        S(
          'A Terraform project lives in a dedicated working directory such as terraform-project/.',
          {
            dir: Z('terraform-project/', 42, 50, 74, 82, 'soft'),
          }
        ),
        S(
          'Core .tf files organize responsibilities: provider.tf for providers, main.tf for resources, variables.tf and outputs.tf for I/O.',
          {
            p: F('provider.tf', 19, 36, 'soft', 'cloud plugin', 13),
            m: F('main.tf', 38, 36, 'brand', 'resources', 13),
            v: F('variables.tf', 57, 36, 'soft', 'inputs', 13),
            o: F('outputs.tf', 28, 70, 'soft', 'exports', 13),
          }
        ),
        S(
          'terraform.tfvars supplies variable values, while .gitignore keeps .terraform/ and sensitive state files out of Git.',
          {
            tv: F('terraform.tfvars', 48, 70, 'warn', 'var values', 14),
            gi: F('.gitignore', 67, 70, 'dim', 'excludes state', 13),
          }
        ),
        S(
          'When you run Terraform commands, Terraform automatically loads and merges all *.tf files in the directory.',
          {
            eng: B('Terraform CLI', 90, 50, 'ok', 'auto-loads *.tf', 16),
          },
          { edges: [['dir', 'eng', 'merges *.tf', 'ok']] }
        ),
      ],
      m: {
        h: 580,
        def: {
          dir: g(50, 38, 92, 62),
          p: g(26, 22, 40),
          m: g(74, 22, 40),
          v: g(26, 40, 40),
          o: g(74, 40, 40),
          tv: g(26, 58, 42),
          gi: g(74, 58, 40),
          eng: g(50, 84, 58),
        },
        edges: {
          3: [['dir', 'eng', 'loads *.tf', 'ok']],
        },
      },
    },
  ],
};
