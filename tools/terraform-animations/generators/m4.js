const { Z, F, B, P, C, V, L, N, K, S, chain, g } = require('./lib');

module.exports = {
  id: '04',
  title: 'Variables, Outputs and Expressions',
  subs: [
    // 04.1 What Are Terraform Variables?
    {
      id: '04.1',
      title: 'What Are Terraform Variables?',
      steps: [
        S(
          'Hardcoding values like region = "ap-south-1" inside provider.tf forces edits whenever you deploy elsewhere.',
          {
            hc: K('provider.tf (Hardcoded)', ['provider "aws" {', '  region = "ap-south-1" # fixed!', '}'], 50, 44, 42),
            w: P('Inflexible across environments', 50, 78, 'warn'),
          }
        ),
        S(
          'Define an input variable in variables.tf with description, type and an optional default value.',
          {
            hc: null,
            w: null,
            vr: K('variables.tf', ['variable "aws_region" {', '  description = "AWS deployment region"', '  type        = string', '  default     = "ap-south-1"', '}'], 26, 50, 40),
          }
        ),
        S(
          'Reference the variable anywhere in your configuration using var.aws_region.',
          {
            pr: K('provider.tf', ['provider "aws" {', '  region = var.aws_region', '}'], 74, 34, 38),
          },
          { edges: [['vr', 'pr', 'var.aws_region', 'ok']] }
        ),
        S(
          'Now the exact same code can deploy to ap-south-1, us-east-1 or any region without editing main files.',
          {
            d1: B('ap-south-1', 64, 76, 'ok', 'Mumbai', 18),
            d2: B('us-east-1', 86, 76, 'soft', 'Virginia', 18),
          },
          { edges: [['vr', 'pr', 'var.aws_region', 'ok'], ['pr', 'd1', '', 'ok'], ['pr', 'd2', 'reusable', 'dash']] }
        ),
      ],
      m: {
        h: 580,
        def: {
          hc: g(50, 32, 88),
          w: g(50, 62),
          vr: g(50, 20, 92),
          pr: g(50, 54, 88),
          d1: g(26, 82, 42),
          d2: g(74, 82, 42),
        },
        edges: {
          2: [['vr', 'pr', 'var.aws_region', 'ok']],
          3: [['vr', 'pr', 'var.aws_region', 'ok'], ['pr', 'd1', '', 'ok'], ['pr', 'd2', 'reusable', 'dash']],
        },
      },
    },

    // 04.2 Types of Terraform Variables
    {
      id: '04.2',
      title: 'Types of Terraform Variables',
      steps: [
        S(
          'Terraform supports primitive variable types: string (text), number (numeric) and bool (true/false).',
          {
            pz: Z('Primitive Types', 26, 48, 42, 74, 'soft'),
            t1: B('string', 26, 28, 'plain', '"production"', 26),
            t2: B('number', 26, 50, 'plain', '3', 26),
            t3: B('bool', 26, 72, 'plain', 'true', 26),
          }
        ),
        S(
          'Terraform also supports collection and structural types: list, map and object.',
          {
            cz: Z('Collection & Structural Types', 74, 48, 42, 74, 'soft'),
            c1: B('list', 74, 28, 'plain', '["dev", "prod"]', 28),
            c2: B('map', 74, 50, 'plain', '{ env = "dev" }', 28),
            c3: B('object', 74, 72, 'plain', 'named attributes', 28),
          }
        ),
        S(
          'Declaring type = number enforces that instance_count receives a numeric value such as default = 2.',
          {
            pz: null, t1: null, t2: null, t3: null,
            cz: null, c1: null, c2: null, c3: null,
            cfg: K('variables.tf', ['variable "instance_count" {', '  type    = number', '  default = 2', '}'], 32, 48, 42),
          }
        ),
        S(
          'Terraform validates inputs against their declared type, rejecting mismatches early.',
          {
            bad: B('"two"', 76, 30, 'bad', 'rejected: not a number', 26),
            ok: B('2', 76, 70, 'ok', 'accepted: valid number', 26),
          },
          { edges: [['cfg', 'bad', 'invalid', 'warn'], ['cfg', 'ok', 'valid', 'ok']] }
        ),
      ],
      m: {
        h: 600,
        def: {
          pz: g(50, 26, 90, 42),
          t1: g(26, 22, 38),
          t2: g(74, 22, 38),
          t3: g(50, 38, 38),
          cz: g(50, 74, 90, 42),
          c1: g(26, 70, 40),
          c2: g(74, 70, 40),
          c3: g(50, 86, 54),
          cfg: g(50, 22, 92),
          bad: g(50, 56, 62),
          ok: g(50, 82, 62),
        },
        edges: {
          3: [['cfg', 'bad', 'invalid', 'warn'], ['cfg', 'ok', 'valid', 'ok']],
        },
      },
    },

    // 04.3 Using terraform.tfvars
    {
      id: '04.3',
      title: 'Using terraform.tfvars',
      steps: [
        S(
          'variables.tf declares the schema for your inputs (aws_region, instance_count).',
          {
            vtf: K('variables.tf', ['variable "aws_region" { type = string }', 'variable "instance_count" { type = number }'], 28, 30, 44),
          }
        ),
        S(
          'Store concrete environment values in a terraform.tfvars file without touching main.tf.',
          {
            tv: K('terraform.tfvars', ['aws_region     = "ap-south-1"', 'instance_count = 2'], 28, 72, 44),
          }
        ),
        S(
          'Terraform automatically loads terraform.tfvars and binds each value to its matching variable.',
          {
            tf: B('Terraform Engine', 64, 50, 'brand', 'auto-loads .tfvars', 20),
          },
          { edges: [['vtf', 'tf', 'schema'], ['tv', 'tf', 'values', 'ok']] }
        ),
        S(
          'Your main.tf uses var.aws_region and var.instance_count to provision 2 instances in ap-south-1.',
          {
            res: B('2 × EC2 Instances', 88, 50, 'ok', 'in ap-south-1', 18),
          },
          { edges: [['vtf', 'tf', 'schema'], ['tv', 'tf', 'values', 'ok'], ['tf', 'res', 'provisions', 'ok']] }
        ),
      ],
      m: {
        h: 580,
        def: {
          vtf: g(50, 14, 92),
          tv: g(50, 38, 92),
          tf: g(50, 62, 56),
          res: g(50, 86, 56),
        },
        edges: {
          2: [['vtf', 'tf', 'schema'], ['tv', 'tf', 'values', 'ok']],
          3: [['vtf', 'tf'], ['tv', 'tf', 'loads', 'ok'], ['tf', 'res', 'provisions', 'ok']],
        },
      },
    },

    // 04.4 What Are Output Values?
    {
      id: '04.4',
      title: 'What Are Output Values?',
      steps: [
        S(
          'After Terraform creates an EC2 instance, AWS assigns dynamic attributes such as its public IP address.',
          {
            ec2: B('aws_instance.web', 16, 48, 'ok', 'public_ip = 13.232.45.10', 20),
          }
        ),
        S(
          'An output block in outputs.tf selects values to expose once infrastructure is provisioned.',
          {
            out: K('outputs.tf', ['output "instance_public_ip" {', '  description = "Public IP address"', '  value       = aws_instance.web.public_ip', '}'], 52, 48, 38),
          },
          { edges: [['ec2', 'out', 'reads attr']] }
        ),
        S(
          'Terraform stores output values in state and displays them after apply.',
          {
            st: V('State Outputs', 88, 48, 'brand', '13.232.45.10', 16),
          },
          { edges: [['ec2', 'out', 'reads'], ['out', 'st', 'exports', 'ok']] }
        ),
        S(
          'Run terraform output or terraform output instance_public_ip to retrieve outputs anytime.',
          {
            st: { tone: 'ok', glow: true },
          },
          {
            term: ['$ terraform output', 'instance_public_ip = "13.232.45.10"', '$ terraform output instance_public_ip', '+ "13.232.45.10"'],
          }
        ),
      ],
      m: {
        h: 560,
        def: {
          ec2: g(50, 14, 62),
          out: g(50, 48, 92),
          st: g(50, 82, 56),
        },
        edges: {
          1: [['ec2', 'out', 'reads attr']],
          2: [['ec2', 'out', 'reads'], ['out', 'st', 'exports', 'ok']],
        },
      },
    },

    // 04.5 What Are Local Values?
    {
      id: '04.5',
      title: 'What Are Local Values?',
      steps: [
        S(
          'Local values assign reusable expressions to named identifiers inside a configuration.',
          {
            loc: K('locals.tf', ['locals {', '  project_name = "devops-platform"', '  environment  = "development"', '  common_tags  = {', '    Project = local.project_name', '    Env     = local.environment', '  }', '}'], 28, 50, 44),
          }
        ),
        S(
          'Instead of repeating the same tag map across multiple resources, reference local.common_tags.',
          {
            s3: K('main.tf', ['resource "aws_s3_bucket" "example" {', '  bucket = "my-terraform-demo-bucket"', '  tags   = local.common_tags', '}'], 74, 30, 40),
          },
          { edges: [['loc', 's3', 'local.common_tags', 'base']] }
        ),
        S(
          'Multiple resources can share the exact same computed local values consistently.',
          {
            ec2: B('aws_instance.web', 74, 72, 'soft', 'tags = local.common_tags', 28),
          },
          { edges: [['loc', 's3', 'local.common_tags'], ['loc', 'ec2', 'local.common_tags']] }
        ),
        S(
          'Updating a local value in one place updates every resource referencing it cleanly.',
          {
            s3: { glow: true },
            ec2: { tone: 'ok', sub: 'Project · Env tags synced' },
          },
          { edges: [['loc', 's3', 'synced', 'ok'], ['loc', 'ec2', 'synced', 'ok']] }
        ),
      ],
      m: {
        h: 600,
        def: {
          loc: g(50, 22, 92),
          s3: g(50, 58, 92),
          ec2: g(50, 86, 66),
        },
        edges: {
          1: [['loc', 's3', 'common_tags']],
          2: [['loc', 's3', 'common_tags'], ['loc', 'ec2', 'common_tags']],
          3: [['loc', 's3', 'synced', 'ok'], ['loc', 'ec2', 'synced', 'ok']],
        },
      },
    },

    // 04.6 Conditional Expressions
    {
      id: '04.6',
      title: 'Conditional Expressions',
      steps: [
        S(
          'Conditional expressions pick between two values using the syntax: condition ? true_val : false_val.',
          {
            cfg: K('main.tf', ['variable "environment" {', '  default = "development"', '}', 'locals {', '  instance_type = var.environment == "production"', '                  ? "t3.small" : "t3.micro"', '}'], 32, 50, 48),
          }
        ),
        S(
          'When var.environment is "development", the condition is false and Terraform selects "t3.micro".',
          {
            inp: B('var.environment', 78, 24, 'soft', '"development"', 24),
            res: B('instance_type', 78, 72, 'ok', '"t3.micro" (false branch)', 26),
          },
          { edges: [['cfg', 'inp'], ['inp', 'res', 'false -> t3.micro', 'ok']] }
        ),
        S(
          'When var.environment changes to "production", the condition is true and Terraform selects "t3.small".',
          {
            inp: { tone: 'brand', sub: '"production"' },
            res: { tone: 'brand', sub: '"t3.small" (true branch)' },
          },
          { edges: [['cfg', 'inp'], ['inp', 'res', 'true -> t3.small', 'ok']] }
        ),
        S(
          'One configuration adapts instance sizing automatically per environment.',
          {
            res: { tone: 'ok', text: 'EC2 Sized Automatically' },
          }
        ),
      ],
      m: {
        h: 580,
        def: {
          cfg: g(50, 22, 94),
          inp: g(50, 56, 58),
          res: g(50, 84, 66),
        },
        edges: {
          1: [['cfg', 'inp'], ['inp', 'res', 't3.micro', 'ok']],
          2: [['cfg', 'inp'], ['inp', 'res', 't3.small', 'ok']],
        },
      },
    },
  ],
};
