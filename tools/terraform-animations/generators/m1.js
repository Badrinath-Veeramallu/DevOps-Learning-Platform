const { Z, F, B, P, C, V, L, N, K, S, chain, g } = require('./lib');

module.exports = {
  id: '01',
  title: 'Introduction to Infrastructure as Code and Terraform',
  subs: [
    // 01.1 What Is Infrastructure as Code?
    {
      id: '01.1',
      title: 'What Is Infrastructure as Code?',
      steps: [
        S(
          'Traditionally, administrators configure servers, networks and security manually inside cloud provider dashboards.',
          {
            adm: B('Administrator', 16, 48, 'plain', 'manual clicks', 18),
            con: Z('Cloud Provider Console', 64, 48, 56, 72, 'warn'),
            ec2: B('EC2 Settings', 52, 36, 'warn', 'OS · type · network', 22),
            dev: B('Dev Env', 78, 30, 'dim', 'clicked by hand', 18),
            prd: B('Prod Env', 78, 66, 'warn', 'config drift!', 18),
          },
          { edges: [['adm', 'ec2', 'manual steps', 'warn'], ['ec2', 'dev'], ['ec2', 'prd', 'drift', 'warn']] }
        ),
        S(
          'Managing hundreds of resources across multiple environments by hand quickly becomes slow and error-prone.',
          {
            adm: { tone: 'bad', sub: 'repetitive work' },
            dev: { tone: 'bad', sub: 'inconsistent' },
            prd: { tone: 'bad', sub: 'hard to repeat' },
          }
        ),
        S(
          'Infrastructure as Code (IaC) replaces manual clicks with version-controlled configuration files describing your infrastructure.',
          {
            con: null,
            ec2: null,
            dev: null,
            prd: null,
            adm: { text: 'Engineer', sub: 'writes code', tone: 'soft', x: 14, y: 48 },
            tf: F('main.tf', 40, 48, 'brand', 'HCL config', 13),
            git: B('Git Repository', 66, 48, 'soft', 'version control', 18),
          },
          { edges: [['adm', 'tf', 'writes', 'base'], ['tf', 'git', 'tracked', 'ok']] }
        ),
        S(
          'From one reusable configuration, IaC provisions automated, consistent Dev, Staging and Production environments at scale.',
          {
            git: { x: 60, y: 24 },
            tf: { x: 34, y: 48 },
            dev: B('Dev', 84, 22, 'ok', 'consistent', 16),
            stg: B('Staging', 84, 50, 'ok', 'consistent', 16),
            prd: B('Production', 84, 78, 'ok', 'consistent', 16),
          },
          { edges: [['adm', 'tf', 'writes', 'base'], ['tf', 'git', 'versioned'], ['tf', 'dev', '', 'ok'], ['tf', 'stg', '', 'ok'], ['tf', 'prd', '', 'ok']] }
        ),
      ],
      m: {
        h: 580,
        def: {
          adm: g(50, 11, 52),
          con: g(50, 56, 92, 66),
          ec2: g(50, 38, 60),
          dev: g(27, 68, 40),
          prd: g(73, 68, 40),
          tf: g(50, 36, 36),
          git: g(50, 62, 54),
          stg: g(50, 84, 30),
        },
        ov: {
          2: { adm: { x: 50, y: 11 } },
          3: {
            git: { x: 50, y: 58, w: 54 },
            tf: { x: 50, y: 34, w: 36 },
            dev: { x: 18, y: 84, w: 28 },
            stg: { x: 50, y: 84, w: 28 },
            prd: { x: 82, y: 84, w: 30 },
          },
        },
        edges: {
          0: [['adm', 'ec2', 'manual', 'warn'], ['ec2', 'dev'], ['ec2', 'prd', 'drift', 'warn']],
          3: [['adm', 'tf', 'writes'], ['tf', 'git', 'versioned'], ['tf', 'dev', '', 'ok'], ['tf', 'stg', '', 'ok'], ['tf', 'prd', '', 'ok']],
        },
      },
    },

    // 01.2 What Is Terraform?
    {
      id: '01.2',
      title: 'What Is Terraform?',
      steps: [
        S(
          'Terraform is an Infrastructure as Code tool by HashiCorp that uses human-readable HCL configuration files.',
          {
            hcl: K('main.tf (HCL)', ['resource "aws_instance" "web" {', '  ami           = "ami-0abc123"', '  instance_type = "t3.micro"', '}'], 25, 50, 38),
            tf: B('Terraform CLI', 60, 50, 'brand', 'HashiCorp IaC', 18),
          },
          { edges: [['hcl', 'tf', 'reads HCL', 'base']] }
        ),
        S(
          'Terraform communicates with external platforms through provider plugins across clouds and services.',
          {
            hcl: { x: 19, y: 50, w: 32 },
            tf: { x: 50, y: 50, glow: true },
            aws: P('AWS', 82, 18, 'soft'),
            az: P('Azure', 82, 34, 'soft'),
            gcp: P('GCP', 82, 50, 'soft'),
            k8s: P('Kubernetes', 82, 66, 'soft'),
            gh: P('GitHub', 82, 82, 'soft'),
          },
          { edges: [['hcl', 'tf', 'reads'], ['tf', 'aws'], ['tf', 'az'], ['tf', 'gcp'], ['tf', 'k8s'], ['tf', 'gh']] }
        ),
        S(
          'Instead of clicking inside the AWS Console, Terraform calls the AWS provider API directly from your configuration.',
          {
            az: { tone: 'dim' },
            gcp: { tone: 'dim' },
            k8s: { tone: 'dim' },
            gh: { tone: 'dim' },
            aws: { tone: 'brand', text: 'AWS Provider' },
          },
          { edges: [['hcl', 'tf', 'parses'], ['tf', 'aws', 'API call', 'ok']] }
        ),
        S(
          'The AWS EC2 instance is provisioned automatically and tracked by Terraform.',
          {
            az: null,
            gcp: null,
            k8s: null,
            gh: null,
            ec2: B('AWS EC2 Instance', 82, 58, 'ok', 't3.micro running', 22),
          },
          { edges: [['hcl', 'tf', 'parses'], ['tf', 'aws', 'API call', 'ok'], ['aws', 'ec2', 'creates', 'ok']] }
        ),
      ],
      m: {
        h: 580,
        def: {
          hcl: g(50, 15, 92),
          tf: g(50, 42, 48),
          aws: g(26, 66),
          az: g(74, 66),
          gcp: g(26, 76),
          k8s: g(74, 76),
          gh: g(50, 86),
          ec2: g(50, 86, 56),
        },
        ov: {
          1: { hcl: { x: 50, y: 15, w: 92 }, tf: { x: 50, y: 42, glow: true } },
          2: { aws: { x: 50, y: 64, tone: 'brand', text: 'AWS Provider' }, az: null, gcp: null, k8s: null, gh: null },
        },
        edges: {
          1: [['hcl', 'tf', 'reads HCL'], ['tf', 'aws'], ['tf', 'az']],
          2: [['hcl', 'tf', 'parses'], ['tf', 'aws', 'API call', 'ok']],
          3: [['hcl', 'tf', 'parses'], ['tf', 'aws', 'API call', 'ok'], ['aws', 'ec2', 'creates', 'ok']],
        },
      },
    },

    // 01.3 How Terraform Works
    {
      id: '01.3',
      title: 'How Terraform Works',
      steps: [
        S(
          'Step 1: Write a declarative configuration file describing the AWS S3 bucket you want.',
          {
            cfg: K('main.tf', ['resource "aws_s3_bucket" "example" {', '  bucket = "my-terraform-demo-bucket"', '}'], 20, 48, 34),
          }
        ),
        S(
          'Step 2: Run terraform init to initialize the project and download the required provider plugin.',
          {
            tf: B('Terraform Core', 54, 48, 'brand', 'AWS plugin ready', 18),
          },
          {
            edges: [['cfg', 'tf', 'reads config']],
            term: ['$ terraform init', '+ Downloading hashicorp/aws...', '+ Terraform initialized!'],
          }
        ),
        S(
          'Step 3: Run terraform plan to preview what actions Terraform will take to reach the desired state.',
          {
            pln: B('Execution Plan', 84, 24, 'warn', '+1 to add', 20),
          },
          {
            edges: [['cfg', 'tf', 'reads'], ['tf', 'pln', 'computes diff', 'dash']],
            term: ['$ terraform plan', '+ aws_s3_bucket.example will be created'],
          }
        ),
        S(
          'Step 4: Run terraform apply so Terraform creates the S3 bucket in AWS.',
          {
            pln: { tone: 'ok', sub: 'approved' },
            s3: V('S3 Bucket', 84, 62, 'ok', 'my-terraform-demo-bucket', 18),
          },
          {
            edges: [['cfg', 'tf', 'reads'], ['tf', 's3', 'creates', 'ok']],
            term: ['$ terraform apply -auto-approve', '+ Apply complete! Resources: 1 added.'],
          }
        ),
        S(
          'Terraform records the created bucket in state so future plans know the infrastructure already exists.',
          {
            st: F('terraform.tfstate', 56, 82, 'soft', 'tracks example', 16),
          },
          {
            edges: [['cfg', 'tf'], ['tf', 's3', 'managed', 'ok'], ['tf', 'st', 'updates', 'ok']],
          }
        ),
      ],
      m: {
        h: 600,
        def: {
          cfg: g(50, 14, 92),
          tf: g(50, 39, 50),
          pln: g(50, 62, 50),
          s3: g(28, 84, 40),
          st: g(74, 84, 40),
        },
        ov: {
          3: { s3: { x: 50, y: 82, w: 50 } },
          4: { s3: { x: 26, y: 84, w: 40 }, st: { x: 74, y: 84, w: 40 } },
        },
        edges: {
          1: [['cfg', 'tf', 'reads config']],
          2: [['cfg', 'tf', 'reads'], ['tf', 'pln', 'diff', 'dash']],
          3: [['cfg', 'tf', 'reads'], ['tf', 's3', 'creates', 'ok']],
          4: [['cfg', 'tf'], ['tf', 's3', 'managed', 'ok'], ['tf', 'st', 'updates', 'ok']],
        },
      },
    },

    // 01.4 Declarative vs Imperative Approach
    {
      id: '01.4',
      title: 'Declarative vs Imperative Approach',
      steps: [
        S(
          'An imperative script focuses on the process: you write every step the computer must execute in order.',
          {
            iz: Z('Imperative · Shell Script', 26, 50, 44, 78, 'warn'),
            ic: K('deploy.sh', ['1. Check if bucket exists', '2. If missing, run create-bucket', '3. Apply encryption & tags'], 26, 52, 38),
          }
        ),
        S(
          'With imperative scripts, you must manually handle conditionals, ordering and re-run safety.',
          {
            ierr: P('breaks if step 2 already exists!', 26, 82, 'bad'),
          }
        ),
        S(
          'A declarative configuration focuses on the final result: you describe only the desired infrastructure state.',
          {
            dz: Z('Declarative · Terraform', 74, 50, 44, 78, 'soft'),
            dc: K('main.tf', ['resource "aws_s3_bucket" "demo" {', '  bucket = "demo-bucket"', '}'], 74, 42, 38),
          }
        ),
        S(
          'Terraform compares current reality against your desired state and determines the required actions automatically.',
          {
            tf: B('Terraform Engine', 74, 74, 'brand', 'figures out actions', 28),
          },
          { edges: [['dc', 'tf', 'desired state', 'ok']] }
        ),
      ],
      m: {
        h: 620,
        def: {
          iz: g(50, 26, 92, 42),
          ic: g(50, 23, 86),
          ierr: g(50, 41),
          dz: g(50, 74, 92, 46),
          dc: g(50, 68, 86),
          tf: g(50, 88, 62),
        },
        edges: {
          3: [['dc', 'tf', 'desired', 'ok']],
        },
      },
    },

    // 01.5 Terraform vs Manual Infrastructure Management
    {
      id: '01.5',
      title: 'Terraform vs Manual Infrastructure Management',
      steps: [
        S(
          'Manual management relies on cloud dashboards, making configuration repetitive and hard to replicate.',
          {
            mz: Z('Manual Management', 25, 50, 42, 78, 'warn'),
            m1: B('Cloud Dashboard', 25, 36, 'warn', 'click-by-click setup', 28),
            m2: B('No Audit Trail', 25, 68, 'bad', 'hard to track changes', 28),
          },
          { edges: [['m1', 'm2', 'undocumented', 'warn']] }
        ),
        S(
          'Terraform defines infrastructure as reusable HCL code stored alongside application source files.',
          {
            tz: Z('Terraform IaC', 75, 50, 42, 78, 'soft'),
            t1: F('main.tf', 61, 34, 'brand', 'reusable code', 13),
            c1: C('v1', 76, 34, 'soft', 'Git commit', 6),
          },
          { edges: [['m1', 'm2', 'undocumented', 'warn'], ['t1', 'c1', 'tracked', 'ok']] }
        ),
        S(
          'Every infrastructure modification is committed to Git for review, history and rollback.',
          {
            c2: C('v2', 89, 34, 'brand', 'PR review', 6),
          },
          { edges: [['m1', 'm2', 'undocumented', 'warn'], ['t1', 'c1'], ['c1', 'c2', '', 'ok']] }
        ),
        S(
          'Terraform provisions consistent environments every time, eliminating manual drift.',
          {
            env: B('Consistent Environments', 75, 70, 'ok', 'Dev = Staging = Prod', 30),
          },
          { edges: [['m1', 'm2', 'undocumented', 'warn'], ['c1', 'c2', '', 'ok'], ['t1', 'env', 'provisions', 'ok']] }
        ),
      ],
      m: {
        h: 600,
        def: {
          mz: g(50, 22, 92, 36),
          m1: g(50, 17, 68),
          m2: g(50, 33, 68),
          tz: g(50, 70, 92, 52),
          t1: g(24, 60, 34),
          c1: g(58, 60, 13),
          c2: g(82, 60, 13),
          env: g(50, 84, 72),
        },
        edges: {
          0: [['m1', 'm2', 'no log', 'warn']],
          1: [['m1', 'm2', 'no log', 'warn'], ['t1', 'c1', 'Git', 'ok']],
          2: [['m1', 'm2', 'no log', 'warn'], ['t1', 'c1'], ['c1', 'c2', '', 'ok']],
          3: [['m1', 'm2', 'no log', 'warn'], ['c1', 'c2', '', 'ok'], ['t1', 'env', 'provisions', 'ok']],
        },
      },
    },
  ],
};
