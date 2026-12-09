const { Z, F, B, P, C, V, L, N, K, S, chain, g } = require('./lib');

module.exports = {
  id: '05',
  title: 'Terraform State Management and Remote Backends',
  subs: [
    // 05.1 What Is Terraform State?
    {
      id: '05.1',
      title: 'What Is Terraform State?',
      steps: [
        S(
          'Terraform state is a JSON record stored by default in terraform.tfstate.',
          {
            cfg: F('main.tf', 18, 30, 'soft', 'desired config', 14),
            st: V('terraform.tfstate', 50, 52, 'brand', 'resource record', 20),
            aws: B('AWS Infrastructure', 82, 30, 'ok', 'real resources', 22),
          },
          { edges: [['cfg', 'st', 'maps'], ['st', 'aws', 'tracks IDs', 'ok']] }
        ),
        S(
          'State records which resources Terraform manages, their cloud IDs, relationships and last known values.',
          {
            st: { sub: 'IDs · deps · attributes', glow: true },
            p1: P('managed resources', 24, 82, 'soft'),
            p2: P('resource IDs', 50, 82, 'soft'),
            p3: P('dependencies', 76, 82, 'soft'),
          },
          { edges: [['cfg', 'st'], ['st', 'aws', '', 'ok'], ['st', 'p1'], ['st', 'p2'], ['st', 'p3']] }
        ),
        S(
          'When you run terraform plan, Terraform compares Config, State and real Cloud infrastructure.',
          {
            p1: null, p2: null, p3: null,
            pln: B('terraform plan', 50, 84, 'warn', 'compares all 3', 22),
          },
          { edges: [['cfg', 'pln', 'desired'], ['st', 'pln', 'known'], ['aws', 'pln', 'actual', 'dash']] }
        ),
        S(
          'From that comparison, Terraform determines the exact create, update or destroy actions needed.',
          {
            pln: { tone: 'ok', sub: 'exact diff computed' },
          },
          { edges: [['cfg', 'pln', '', 'ok'], ['st', 'pln', '', 'ok'], ['aws', 'pln', '', 'ok']] }
        ),
      ],
      m: {
        h: 580,
        def: {
          cfg: g(26, 16, 40),
          aws: g(74, 16, 44),
          st: g(50, 48, 56),
          p1: g(26, 76),
          p2: g(74, 76),
          p3: g(50, 88),
          pln: g(50, 82, 58),
        },
        edges: {
          0: [['cfg', 'st', 'maps'], ['st', 'aws', 'tracks', 'ok']],
          1: [['cfg', 'st'], ['st', 'aws', '', 'ok'], ['st', 'p1'], ['st', 'p2']],
          2: [['cfg', 'pln', 'desired'], ['st', 'pln', 'known'], ['aws', 'pln', 'actual', 'dash']],
          3: [['cfg', 'pln', '', 'ok'], ['st', 'pln', '', 'ok'], ['aws', 'pln', '', 'ok']],
        },
      },
    },

    // 05.2 Why Is Terraform State Important?
    {
      id: '05.2',
      title: 'Why Is Terraform State Important?',
      steps: [
        S(
          'Suppose Terraform creates three EC2 instances and saves their unique AWS IDs in terraform.tfstate.',
          {
            st: V('terraform.tfstate', 20, 50, 'brand', 'tracks i-01, i-02, i-03', 20),
            e1: B('EC2 i-01', 62, 22, 'ok', 'tracked', 18),
            e2: B('EC2 i-02', 62, 50, 'ok', 'tracked', 18),
            e3: B('EC2 i-03', 62, 78, 'ok', 'tracked', 18),
          },
          { edges: [['st', 'e1'], ['st', 'e2'], ['st', 'e3']] }
        ),
        S(
          'Later, you change your configuration from 3 instances down to 2 instances.',
          {
            cfg: F('main.tf', 20, 18, 'soft', 'count = 2', 14),
            e3: { tone: 'warn', sub: 'marked for removal' },
          },
          { edges: [['cfg', 'st', 'diff'], ['st', 'e1'], ['st', 'e2'], ['st', 'e3', 'remove', 'warn']] }
        ),
        S(
          'Because state remembers each instance ID, Terraform cleanly removes only i-03 and keeps i-01 and i-02.',
          {
            e3: { tone: 'dim', sub: 'destroyed cleanly' },
            ok: B('Lifecycle Managed', 88, 50, 'ok', 'no duplicates', 18),
          },
          { edges: [['st', 'e1', '', 'ok'], ['st', 'e2', '', 'ok'], ['e1', 'ok', '', 'ok'], ['e2', 'ok', '', 'ok']] }
        ),
        S(
          'Without reliable state, Terraform could lose track of existing resources and create duplicates or orphans.',
          {
            ok: { tone: 'bad', text: 'Without State', sub: 'duplicates & lost tracking' },
          }
        ),
      ],
      m: {
        h: 580,
        def: {
          cfg: g(26, 14, 38),
          st: g(50, 38, 60),
          e1: g(20, 66, 30),
          e2: g(50, 66, 30),
          e3: g(80, 66, 30),
          ok: g(50, 88, 62),
        },
        ov: {
          0: { st: { x: 50, y: 26, w: 56 } },
          1: { st: { x: 74, y: 14, w: 42 }, cfg: { x: 24, y: 14, w: 34 } },
        },
        edges: {
          0: [['st', 'e1'], ['st', 'e2'], ['st', 'e3']],
          1: [['cfg', 'st', 'diff'], ['st', 'e3', 'remove', 'warn']],
          2: [['st', 'e1', '', 'ok'], ['st', 'e2', '', 'ok'], ['e2', 'ok', '', 'ok']],
        },
      },
    },

    // 05.3 Common State Commands
    {
      id: '05.3',
      title: 'Common State Commands',
      steps: [
        S(
          'terraform state list lists every resource address recorded in terraform.tfstate.',
          {
            st: V('terraform.tfstate', 20, 50, 'brand', 'state file', 18),
            c1: B('state list', 56, 22, 'brand', 'list addresses', 20),
            c2: B('state show', 56, 50, 'soft', 'inspect 1 resource', 20),
            c3: B('show / refresh', 56, 78, 'soft', 'full state & sync', 20),
          },
          {
            edges: [['st', 'c1', 'reads', 'ok']],
            term: ['$ terraform state list', 'aws_s3_bucket.example'],
          }
        ),
        S(
          'terraform state show inspects all recorded attributes of a specific resource.',
          {
            c1: { tone: 'ok' },
            c2: { tone: 'brand', glow: true },
          },
          {
            edges: [['st', 'c2', 'inspects', 'ok']],
            term: ['$ terraform state show aws_s3_bucket.example', '+ arn = "arn:aws:s3:::my-demo"'],
          }
        ),
        S(
          'terraform show prints the full state in a readable format.',
          {
            c2: { tone: 'ok', glow: false },
            c3: { tone: 'brand', text: 'terraform show' },
          },
          {
            edges: [['st', 'c3', 'prints', 'ok']],
            term: ['$ terraform show'],
          }
        ),
        S(
          'terraform plan -refresh-only syncs state with real cloud values without changing infrastructure.',
          {
            c3: { tone: 'ok', text: '-refresh-only', sub: 'detects out-of-band diffs' },
            aws: B('AWS Reality', 86, 50, 'ok', 'read-only check', 18),
          },
          {
            edges: [['st', 'c3', 'updates', 'ok'], ['aws', 'c3', 'reads', 'dash']],
            term: ['$ terraform plan -refresh-only', '+ State refreshed safely'],
          }
        ),
      ],
      m: {
        h: 560,
        def: {
          st: g(50, 13, 52),
          c1: g(50, 32, 58),
          c2: g(50, 50, 58),
          c3: g(50, 68, 58),
          aws: g(50, 88, 52),
        },
        ov: {
          3: { c3: { x: 50, y: 68 }, aws: { x: 50, y: 88 } },
        },
        edges: {
          0: [['st', 'c1', 'reads', 'ok']],
          1: [['st', 'c2', 'inspects', 'ok']],
          2: [['st', 'c3', 'prints', 'ok']],
          3: [['st', 'c3', 'updates', 'ok'], ['aws', 'c3', 'reads', 'dash']],
        },
      },
    },

    // 05.4 Local vs Remote State
    {
      id: '05.4',
      title: 'Local vs Remote State',
      steps: [
        S(
          'With Local State, terraform.tfstate lives on a single laptop—fine for solo tests, risky for teams.',
          {
            d1: B('Developer A', 20, 26, 'plain', 'has local tfstate', 20),
            ls: V('Local tfstate', 20, 68, 'warn', 'on Laptop A only', 18),
          },
          { edges: [['d1', 'ls', 'reads/writes']] }
        ),
        S(
          'If Developer B runs terraform apply without Developer A’s local file, conflicts or duplicate resources occur.',
          {
            d2: B('Developer B', 48, 26, 'bad', 'missing state!', 20),
            ls: { tone: 'bad' },
          },
          { edges: [['d1', 'ls'], ['d2', 'ls', 'out of sync', 'warn']] }
        ),
        S(
          'Remote State stores terraform.tfstate in a shared backend such as Amazon S3.',
          {
            ls: null,
            rz: Z('Remote Backend (Team)', 78, 50, 36, 78, 'soft'),
            s3: V('Amazon S3 Backend', 78, 52, 'brand', 'shared terraform.tfstate', 24),
          }
        ),
        S(
          'Both developers read and write the same central remote state safely.',
          {
            d1: { x: 24, y: 28, tone: 'ok', sub: 'connected to S3' },
            d2: { x: 24, y: 72, tone: 'ok', sub: 'connected to S3' },
            s3: { tone: 'ok' },
          },
          { edges: [['d1', 's3', 'shared state', 'ok'], ['d2', 's3', 'shared state', 'ok']] }
        ),
      ],
      m: {
        h: 580,
        def: {
          d1: g(26, 14, 42),
          d2: g(74, 14, 42),
          ls: g(50, 44, 52),
          rz: g(50, 74, 90, 42),
          s3: g(50, 76, 62),
        },
        ov: {
          3: { d1: { x: 26, y: 20, tone: 'ok', sub: 'uses S3' }, d2: { x: 74, y: 20, tone: 'ok', sub: 'uses S3' } },
        },
        edges: {
          0: [['d1', 'ls', 'local']],
          1: [['d1', 'ls'], ['d2', 'ls', 'missing!', 'warn']],
          3: [['d1', 's3', 'shared', 'ok'], ['d2', 's3', 'shared', 'ok']],
        },
      },
    },

    // 05.5 Remote State and State Locking
    {
      id: '05.5',
      title: 'Remote State and State Locking',
      steps: [
        S(
          'When two engineers run terraform apply simultaneously on shared state, concurrent writes risk corruption.',
          {
            d1: B('Engineer A', 16, 28, 'soft', 'terraform apply', 18),
            d2: B('Engineer B', 16, 72, 'soft', 'terraform apply', 18),
            s3: V('S3 Remote State', 80, 50, 'brand', 'encrypted + versioned', 22),
          },
          { edges: [['d1', 's3', 'apply'], ['d2', 's3', 'apply']] }
        ),
        S(
          'State locking grants an exclusive lock to Engineer A before modifying terraform.tfstate.',
          {
            lk: B('State Lock', 48, 50, 'warn', 'LOCKED by Engineer A', 22),
            d1: { tone: 'brand' },
          },
          { edges: [['d1', 'lk', 'acquires lock', 'ok'], ['lk', 's3', 'writes', 'ok']] }
        ),
        S(
          'Engineer B’s concurrent operation is safely blocked until the lock is released.',
          {
            d2: { tone: 'bad', sub: 'blocked by lock' },
          },
          {
            edges: [['d1', 'lk', 'holds lock', 'ok'], ['d2', 'lk', 'blocked!', 'warn'], ['lk', 's3', 'writes', 'ok']],
            term: ['! Error acquiring the state lock', '! Lock Info: Who: Engineer A'],
          }
        ),
        S(
          'Once Engineer A finishes, the lock releases. Always protect remote state with IAM permissions, encryption and backups.',
          {
            d1: { tone: 'ok', sub: 'apply complete' },
            d2: { tone: 'ok', sub: 'can run next' },
            lk: { tone: 'ok', text: 'Lock Released', sub: 'IAM · TLS · Encryption' },
            s3: { tone: 'ok' },
          },
          { edges: [['d1', 's3', 'done', 'ok'], ['d2', 's3', 'ready', 'ok']] }
        ),
      ],
      m: {
        h: 580,
        def: {
          d1: g(26, 14, 42),
          d2: g(74, 14, 42),
          lk: g(50, 48, 62),
          s3: g(50, 82, 62),
        },
        edges: {
          0: [['d1', 's3', 'apply'], ['d2', 's3', 'apply']],
          1: [['d1', 'lk', 'locks', 'ok'], ['lk', 's3', 'writes', 'ok']],
          2: [['d1', 'lk', 'holds', 'ok'], ['d2', 'lk', 'blocked', 'warn'], ['lk', 's3', 'writes', 'ok']],
          3: [['d1', 's3', 'done', 'ok'], ['d2', 's3', 'ready', 'ok']],
        },
      },
    },

    // 05.6 Understanding Infrastructure Drift
    {
      id: '05.6',
      title: 'Understanding Infrastructure Drift',
      steps: [
        S(
          'Initially, Config, State and real AWS infrastructure are in complete agreement (t3.micro).',
          {
            cfg: F('main.tf', 16, 48, 'ok', 't3.micro', 14),
            st: V('terraform.tfstate', 50, 48, 'ok', 't3.micro', 18),
            aws: B('AWS EC2', 84, 48, 'ok', 't3.micro', 18),
          },
          { edges: [['cfg', 'st', 'matches', 'ok'], ['st', 'aws', 'matches', 'ok']] }
        ),
        S(
          'Drift occurs when someone changes infrastructure manually in the AWS Console (e.g., resizing to t3.large).',
          {
            aws: { tone: 'warn', sub: 't3.large (manual edit!)' },
            adm: P('Manual Console Change', 84, 18, 'bad'),
          },
          { edges: [['cfg', 'st', 'matches', 'ok'], ['adm', 'aws', 'outside TF', 'warn']] }
        ),
        S(
          'During terraform plan, Terraform checks AWS and detects the difference between code and reality.',
          {
            adm: null,
            pln: B('Drift Detected', 50, 82, 'warn', '~ t3.large -> t3.micro', 26),
          },
          {
            edges: [['cfg', 'pln', 'wants micro'], ['aws', 'pln', 'has large', 'warn']],
            term: ['$ terraform plan', '~ instance_type: "t3.large" -> "t3.micro"'],
          }
        ),
        S(
          'Running terraform apply reconciles the EC2 instance back to t3.micro so reality matches code.',
          {
            aws: { tone: 'ok', sub: 't3.micro restored' },
            pln: { tone: 'ok', text: 'In Sync Again', sub: 'drift eliminated' },
          },
          {
            edges: [['cfg', 'st', 'synced', 'ok'], ['st', 'aws', 'restored', 'ok']],
            term: ['$ terraform apply -auto-approve', '+ Apply complete! Resources: 0 added, 1 changed.'],
          }
        ),
      ],
      m: {
        h: 580,
        def: {
          adm: g(50, 12),
          aws: g(50, 32, 58),
          st: g(50, 56, 56),
          cfg: g(50, 80, 40),
          pln: g(50, 86, 62),
        },
        ov: {
          2: { cfg: { x: 20, y: 82, w: 30 }, pln: { x: 72, y: 82, w: 46 } },
          3: { cfg: { x: 50, y: 80, w: 40 }, pln: { x: 50, y: 92, w: 54 } },
        },
        edges: {
          0: [['cfg', 'st', 'matches', 'ok'], ['st', 'aws', 'matches', 'ok']],
          1: [['adm', 'aws', 'manual', 'warn'], ['cfg', 'st', 'matches', 'ok']],
          2: [['cfg', 'pln', 'micro'], ['aws', 'pln', 'large', 'warn']],
          3: [['cfg', 'st', 'synced', 'ok'], ['st', 'aws', 'synced', 'ok']],
        },
      },
    },

    // 05.7 Importing Existing Infrastructure
    {
      id: '05.7',
      title: 'Importing Existing Infrastructure',
      steps: [
        S(
          'An existing S3 bucket (my-existing-bucket) was created manually and is not yet tracked by Terraform.',
          {
            s3: V('my-existing-bucket', 84, 48, 'warn', 'unmanaged in AWS', 18),
            st: V('terraform.tfstate', 54, 48, 'dim', 'empty state', 18),
          }
        ),
        S(
          'First, write the matching resource block in main.tf to represent the existing bucket.',
          {
            cfg: K('main.tf', ['resource "aws_s3_bucket" "example" {', '  bucket = "my-existing-bucket"', '}'], 20, 48, 34),
          }
        ),
        S(
          'Run terraform import aws_s3_bucket.example my-existing-bucket to record the bucket in state.',
          {
            st: { tone: 'brand', sub: 'mapped to example' },
          },
          {
            edges: [['cfg', 'st', 'address'], ['s3', 'st', 'imported ID', 'ok']],
            term: ['$ terraform import aws_s3_bucket.example my-existing-bucket', '+ Import successful!'],
          }
        ),
        S(
          'Run terraform plan to confirm your configuration matches the imported resource with zero unexpected changes.',
          {
            st: { tone: 'ok', sub: 'tracks example' },
            s3: { tone: 'ok', sub: 'managed by Terraform' },
          },
          {
            edges: [['cfg', 'st', 'in sync', 'ok'], ['st', 's3', 'managed', 'ok']],
            term: ['$ terraform plan', '+ No changes. Infrastructure matches configuration.'],
          }
        ),
      ],
      m: {
        h: 580,
        def: {
          cfg: g(50, 18, 92),
          st: g(50, 52, 56),
          s3: g(50, 82, 58),
        },
        edges: {
          2: [['cfg', 'st', 'address'], ['s3', 'st', 'imported', 'ok']],
          3: [['cfg', 'st', 'in sync', 'ok'], ['st', 's3', 'managed', 'ok']],
        },
      },
    },
  ],
};
