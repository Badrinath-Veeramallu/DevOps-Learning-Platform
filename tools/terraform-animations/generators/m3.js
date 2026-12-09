const { Z, F, B, P, C, V, L, N, K, S, chain, g } = require('./lib');

module.exports = {
  id: '03',
  title: 'Terraform Configuration and Core Resources',
  subs: [
    // 03.1 What Is HCL?
    {
      id: '03.1',
      title: 'What Is HCL?',
      steps: [
        S(
          'HashiCorp Configuration Language (HCL) describes infrastructure using readable blocks, arguments and expressions.',
          {
            hcl: K('main.tf (HCL)', ['resource "aws_s3_bucket" "example" {', '  bucket = "my-terraform-demo-bucket"', '}'], 32, 48, 46),
          }
        ),
        S(
          'The block keyword "resource" declares an infrastructure object, and "aws_s3_bucket" specifies its provider resource type.',
          {
            b1: B('resource', 74, 24, 'brand', 'block type', 22),
            b2: B('aws_s3_bucket', 74, 52, 'soft', 'resource type', 22),
          },
          { edges: [['hcl', 'b1'], ['hcl', 'b2']] }
        ),
        S(
          '"example" is the local name inside your module, and bucket = "..." is a configuration argument inside the block.',
          {
            b1: { x: 74, y: 18 },
            b2: { x: 74, y: 42 },
            b3: B('example', 74, 66, 'soft', 'local resource name', 22),
            b4: B('bucket = "..."', 74, 88, 'plain', 'argument', 22),
          },
          { edges: [['hcl', 'b1'], ['hcl', 'b2'], ['hcl', 'b3'], ['hcl', 'b4']] }
        ),
        S(
          'Together, resource type and local name form the unique Terraform resource address: aws_s3_bucket.example.',
          {
            b1: null,
            b2: null,
            b3: null,
            b4: null,
            addr: B('aws_s3_bucket.example', 76, 48, 'ok', 'unique resource address', 28),
          },
          { edges: [['hcl', 'addr', 'identifies', 'ok']] }
        ),
      ],
      m: {
        h: 560,
        def: {
          hcl: g(50, 18, 92),
          b1: g(26, 48, 42),
          b2: g(74, 48, 42),
          b3: g(26, 74, 42),
          b4: g(74, 74, 42),
          addr: g(50, 56, 76),
        },
        ov: {
          2: { b1: { x: 26, y: 48 }, b2: { x: 74, y: 48 } },
        },
        edges: {
          1: [['hcl', 'b1'], ['hcl', 'b2']],
          2: [['hcl', 'b1'], ['hcl', 'b2'], ['hcl', 'b3'], ['hcl', 'b4']],
          3: [['hcl', 'addr', 'identifies', 'ok']],
        },
      },
    },

    // 03.2 Understanding Terraform Resources
    {
      id: '03.2',
      title: 'Understanding Terraform Resources',
      steps: [
        S(
          'Resources are the core infrastructure objects Terraform creates and manages: EC2, S3, VPCs, Security Groups and IAM roles.',
          {
            tf: B('Terraform Resources', 50, 20, 'brand', 'managed objects', 26),
            r1: P('EC2 instances', 14, 58, 'soft'),
            r2: P('S3 buckets', 34, 58, 'soft'),
            r3: P('VPCs', 52, 58, 'soft'),
            r4: P('Security groups', 70, 58, 'soft'),
            r5: P('IAM roles', 88, 58, 'soft'),
          },
          { edges: [['tf', 'r1'], ['tf', 'r2'], ['tf', 'r3'], ['tf', 'r4'], ['tf', 'r5']] }
        ),
        S(
          'An aws_instance block specifies the AMI (valid for the chosen AWS region), instance type and tags.',
          {
            tf: null,
            r1: null,
            r2: null,
            r3: null,
            r4: null,
            r5: null,
            cfg: K('main.tf', ['resource "aws_instance" "web" {', '  ami           = "ami-xxxxxxxx"', '  instance_type = "t3.micro"', '  tags = { Name = "Terraform-Web-Server" }', '}'], 24, 50, 40),
          }
        ),
        S(
          'The AWS Provider validates the AMI in the target region and calls the EC2 API.',
          {
            prv: B('AWS Provider', 60, 50, 'brand', 'ap-south-1 API', 18),
          },
          { edges: [['cfg', 'prv', 'creates']] }
        ),
        S(
          'Terraform provisions the EC2 instance (aws_instance.web) with the Terraform-Web-Server tag.',
          {
            ec2: B('EC2: web', 86, 50, 'ok', 't3.micro · tagged', 18),
          },
          { edges: [['cfg', 'prv'], ['prv', 'ec2', 'provisions', 'ok']] }
        ),
      ],
      m: {
        h: 580,
        def: {
          tf: g(50, 14, 58),
          r1: g(26, 36),
          r2: g(74, 36),
          r3: g(26, 52),
          r4: g(74, 52),
          r5: g(50, 68),
          cfg: g(50, 22, 92),
          prv: g(50, 56, 52),
          ec2: g(50, 82, 54),
        },
        edges: {
          0: [['tf', 'r1'], ['tf', 'r2']],
          2: [['cfg', 'prv', 'creates']],
          3: [['cfg', 'prv'], ['prv', 'ec2', 'provisions', 'ok']],
        },
      },
    },

    // 03.3 Understanding Data Sources
    {
      id: '03.3',
      title: 'Understanding Data Sources',
      steps: [
        S(
          'Unlike resource blocks, a data source reads information about existing infrastructure without creating or managing it.',
          {
            ds: B('Data Source', 22, 48, 'soft', 'read-only query', 20),
            ex: B('Existing AWS Infra', 78, 48, 'plain', 'already exists', 22),
          },
          { edges: [['ds', 'ex', 'reads only', 'dash']] }
        ),
        S(
          'Example: data "aws_caller_identity" "current" queries AWS for the active account credentials.',
          {
            ds: null,
            ex: null,
            cfg: K('data.tf', ['data "aws_caller_identity" "current" {}', '', 'output "account_id" {', '  value = data.aws_caller_identity.current.account_id', '}'], 32, 50, 48),
          }
        ),
        S(
          'Terraform calls AWS STS during plan/apply to fetch the account ID without modifying any cloud resource.',
          {
            sts: B('AWS STS', 76, 28, 'brand', 'returns account_id', 22),
          },
          { edges: [['cfg', 'sts', 'queries', 'dash']] }
        ),
        S(
          'The output block exposes data.aws_caller_identity.current.account_id for reuse or inspection.',
          {
            out: B('output.account_id', 76, 72, 'ok', '123456789012', 24),
          },
          { edges: [['cfg', 'sts', 'queries', 'dash'], ['sts', 'out', 'exposes', 'ok']] }
        ),
      ],
      m: {
        h: 560,
        def: {
          ds: g(50, 24, 58),
          ex: g(50, 62, 58),
          cfg: g(50, 22, 92),
          sts: g(50, 56, 56),
          out: g(50, 82, 62),
        },
        edges: {
          0: [['ds', 'ex', 'reads only', 'dash']],
          2: [['cfg', 'sts', 'queries', 'dash']],
          3: [['cfg', 'sts', 'queries', 'dash'], ['sts', 'out', 'exposes', 'ok']],
        },
      },
    },

    // 03.4 Resource Dependencies
    {
      id: '03.4',
      title: 'Resource Dependencies',
      steps: [
        S(
          'Terraform automatically detects implicit dependencies when one resource references an attribute of another.',
          {
            cfg: K('main.tf', ['resource "aws_security_group" "web" { ... }', '', 'resource "aws_instance" "web" {', '  vpc_security_group_ids = [aws_security_group.web.id]', '}'], 32, 50, 48),
          }
        ),
        S(
          'Because aws_instance.web references aws_security_group.web.id, Terraform builds a dependency edge in its graph.',
          {
            sg: B('aws_security_group.web', 78, 26, 'soft', 'must exist first', 26),
            ec2: B('aws_instance.web', 78, 74, 'plain', 'depends on SG id', 26),
          },
          { edges: [['sg', 'ec2', 'implicit ref', 'dash']] }
        ),
        S(
          'Step 1: Terraform creates the Security Group first and obtains its sg-0123abcd ID.',
          {
            sg: { tone: 'ok', sub: 'created · sg-0123abcd' },
          },
          { edges: [['sg', 'ec2', 'passes sg.id', 'ok']] }
        ),
        S(
          'Step 2: Terraform creates the EC2 instance attached to that Security Group. Use depends_on for hidden dependencies.',
          {
            ec2: { tone: 'ok', sub: 'attached to sg-0123abcd' },
            note: P('depends_on handles explicit order', 32, 84, 'soft'),
          }
        ),
      ],
      m: {
        h: 580,
        def: {
          cfg: g(50, 18, 92),
          sg: g(50, 46, 66),
          ec2: g(50, 74, 66),
          note: g(50, 90),
        },
        edges: {
          1: [['sg', 'ec2', 'implicit ref', 'dash']],
          2: [['sg', 'ec2', 'passes sg.id', 'ok']],
        },
      },
    },

    // 03.5 Inspecting Resources
    {
      id: '03.5',
      title: 'Inspecting Resources',
      steps: [
        S(
          'Terraform stores details of all created infrastructure in its state file (terraform.tfstate).',
          {
            st: V('terraform.tfstate', 18, 50, 'brand', 'resource inventory', 18),
            r1: B('aws_s3_bucket.example', 52, 32, 'soft', 'tracked resource', 24),
            r2: B('aws_instance.web', 52, 68, 'soft', 'tracked resource', 24),
          },
          { edges: [['st', 'r1'], ['st', 'r2']] }
        ),
        S(
          'Run terraform state list to print the addresses of every resource tracked in state.',
          {
            out: B('CLI Inspection', 84, 50, 'soft', '2 resource addresses', 20),
          },
          {
            edges: [['st', 'r1'], ['st', 'r2'], ['r1', 'out', 'lists']],
            term: ['$ terraform state list', 'aws_s3_bucket.example', 'aws_instance.web'],
          }
        ),
        S(
          'Run terraform state show <address> to inspect all attributes of a single resource.',
          {
            r1: { tone: 'brand', glow: true },
            out: { tone: 'ok', text: 'Bucket Details', sub: 'id · arn · region' },
          },
          {
            edges: [['st', 'r1'], ['r1', 'out', 'shows attrs', 'ok']],
            term: ['$ terraform state show aws_s3_bucket.example', '+ bucket = "my-terraform-demo-bucket"'],
          }
        ),
        S(
          'Run terraform show to display the entire human-readable Terraform-managed state.',
          {
            r1: { tone: 'ok', glow: false },
            r2: { tone: 'ok' },
            out: { text: 'Full State View', sub: 'all managed resources' },
          },
          {
            edges: [['st', 'r1', '', 'ok'], ['st', 'r2', '', 'ok'], ['r1', 'out', '', 'ok'], ['r2', 'out', '', 'ok']],
            term: ['$ terraform show', '+ # aws_s3_bucket.example: ...'],
          }
        ),
      ],
      m: {
        h: 560,
        def: {
          st: g(50, 14, 50),
          r1: g(27, 46, 44),
          r2: g(73, 46, 44),
          out: g(50, 80, 62),
        },
        edges: {
          0: [['st', 'r1'], ['st', 'r2']],
          1: [['st', 'r1'], ['st', 'r2'], ['r1', 'out', 'list']],
          2: [['st', 'r1'], ['r1', 'out', 'shows attrs', 'ok']],
          3: [['st', 'r1', '', 'ok'], ['st', 'r2', '', 'ok'], ['r1', 'out', '', 'ok'], ['r2', 'out', '', 'ok']],
        },
      },
    },
  ],
};
