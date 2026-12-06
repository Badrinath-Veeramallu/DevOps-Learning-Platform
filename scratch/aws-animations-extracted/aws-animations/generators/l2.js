const { Z, F, B, P, K, S, chain, g } = require('./lib');
const POL = ['{', '  "Version": "2012-10-17",', '  "Statement": [{', '    "Effect": "Allow",', '    "Action": ["s3:GetObject"],', '    "Resource": "arn:aws:s3:::example-bucket/*"', '  }]', '}'];
const hlp = (i) => POL.map((l, k) => (k === i ? [l, 'hl'] : l));
const BP = [['Avoid root for daily tasks', 'use a normal IAM identity'], ['Enable MFA', 'multi-factor authentication'], ['Prefer roles to access keys', 'no hardcoded keys'], ['Least privilege', 'only needed permissions'], ['Store secrets securely', 'never in code or images'], ['Review access regularly', 'remove what is unused']];
const bx = (i) => B(BP[i][0], [16, 50, 84][i % 3], i < 3 ? 30 : 66, 'soft', BP[i][1], 28);
const gm = (i) => g(i % 2 ? 74 : 26, 12 + 20 * Math.floor(i / 2), 44);
module.exports = { id: '02', title: 'AWS IAM: Identity and Access Management', subs: [
{ id: '02.1', title: 'Introduction to IAM', steps: [
  S('IAM controls who can access AWS resources and what actions they can perform.',
    { who: B('Who?', 14, 50, 'plain', 'user or service', 16), iam: B('IAM', 50, 50, 'brand', 'checks permissions', 20), res: B('AWS resources', 86, 50, 'soft', 'S3 · EC2 · ECR', 22) }, { edges: [['who', 'iam', 'request'], ['iam', 'res', 'allowed', 'ok']] }),
  S('Without IAM, people would have to share the root account credentials, which is unsafe.',
    { w: P('Sharing root credentials = unsafe', 50, 88, 'bad', '!') }),
  S('With IAM, each person or service gets its own identity and only the permissions it needs.',
    { w: { text: 'Separate identities, minimal permissions', tone: 'ok', ic: '✓' } }),
 ], m: { h: 480, def: { who: g(50, 8, 40), iam: g(50, 30, 44), res: g(50, 52, 56), w: g(50, 78) } } },
{ id: '02.2', title: 'IAM Users and Groups', steps: [
  S('An IAM user is an identity that can access AWS.', { u1: B('Alice', 16, 50, 'brand', 'IAM user', 16) }),
  S('An IAM group organizes several users that share permissions, for example a Developers group.',
    { gz: Z('Developers group', 34, 50, 56, 84), u2: B('Bob', 34, 50, 'soft', 'IAM user', 16), u3: B('Chen', 52, 50, 'soft', 'IAM user', 16) }),
  S('Permissions attached to the group apply to every member.',
    { po: B('Development resources', 86, 50, 'ok', 'access allowed', 22) }, { edges: [['gz', 'po', '', 'ok']] }),
 ], m: { h: 560, edges: { 2: [] }, def: { u1: g(20, 38, 28), gz: g(50, 38, 92, 52), u2: g(50, 38, 28), u3: g(80, 38, 28), po: g(50, 76, 60, 0, { sub: 'granted to the whole group' }) } } },
{ id: '02.3', title: 'IAM Roles', steps: [
  S('An IAM role provides temporary permissions that trusted users or AWS services can assume.',
    { role: B('IAM role', 50, 50, 'brand', 'temporary permissions', 22) }),
  S('An EC2 instance can assume a role, so no long-term access keys have to be stored in the application.',
    { ec2: B('EC2 instance', 14, 50, 'plain', 'no stored keys', 20) }, { edges: [['ec2', 'role', 'assumes', 'ok']] }),
  S('Through the role, the instance can reach an S3 bucket or ECR.',
    { s3: B('S3 bucket', 86, 28, 'ok', null, 18), ecr: B('ECR', 86, 72, 'ok', null, 18) }, { edges: [['ec2', 'role', 'assumes', 'ok'], ['role', 's3', 'allowed', 'ok'], ['role', 'ecr', 'allowed', 'ok']] }),
 ], m: { h: 600, def: { role: g(50, 30, 56), ec2: g(50, 8, 50), s3: g(26, 56, 40), ecr: g(74, 56, 40) } } },
{ id: '02.4', title: 'IAM Policies', steps: [
  S('IAM policies are JSON documents that define which actions are allowed or denied.',
    { p: K('policy.json', POL, 28, 50, 46), l1: P('Effect: Allow or Deny', 80, 25, 'soft'), l2: P('Action: what can be done', 80, 50, 'soft'), l3: P('Resource: which resource', 80, 75, 'soft') }),
  S('Effect says whether the statement allows or denies.', { p: { lines: hlp(3) }, l1: { tone: 'ok' } }),
  S('Action lists the operations. Here only reading objects from S3.', { p: { lines: hlp(4) }, l1: { tone: 'soft' }, l2: { tone: 'ok' } }),
  S('Resource names the target: every object in example-bucket. Together: read-only access to that bucket.',
    { p: { lines: hlp(5) }, l2: { tone: 'soft' }, l3: { tone: 'ok' }, ok: P('Read-only access to example-bucket objects', 50, 92, 'ok', '✓') }),
 ], m: { h: 640, def: { p: g(50, 20, 94), l1: g(50, 44), l2: g(50, 52), l3: g(50, 60), ok: g(50, 76, 0, 0, { text: 'Read-only access to the bucket' }) } } },
{ id: '02.5', title: 'IAM Permissions for Docker', steps: [
  S('A Docker workload on AWS needs permissions to talk to other AWS services.',
    { wl: B('Docker workload', 16, 50, 'brand', 'needs AWS access', 22) }),
  S('ECR permissions to push and pull images, ECS permissions to manage services, CloudWatch permissions for logs.',
    { t1: B('ECR', 80, 20, 'ok', 'push and pull images', 26), t2: B('ECS', 80, 50, 'ok', 'manage container services', 26), t3: B('CloudWatch', 80, 80, 'ok', 'publish and read logs', 26) }, { edges: [['wl', 't1'], ['wl', 't2'], ['wl', 't3']] }),
  S('Grant only the permissions each workload requires.',
    { ok: P('Least privilege: only what the workload needs', 40, 94, 'ok', '✓') }, { edges: [['wl', 't1'], ['wl', 't2'], ['wl', 't3']] }),
 ], m: { h: 600, edges: { 1: [], 2: [] }, def: { wl: g(50, 8, 50), t1: g(50, 28, 60), t2: g(50, 44, 60), t3: g(50, 60, 60), ok: g(50, 80, 0, 0, { text: 'Least privilege: only what is needed' }) } } },
{ id: '02.6', title: 'AWS Security Best Practices', steps: [
  S('Do not use the root account for everyday tasks, enable MFA, and prefer roles to hardcoded access keys.',
    { b1: bx(0), b2: bx(1), b3: bx(2) }),
  S('Apply least privilege, store secrets securely and review access permissions regularly.',
    { b4: bx(3), b5: bx(4), b6: bx(5) }),
  S('Together these practices keep access to your AWS account safe.',
    { b1: { tone: 'ok' }, b2: { tone: 'ok' }, b3: { tone: 'ok' }, b4: { tone: 'ok' }, b5: { tone: 'ok' }, b6: { tone: 'ok' } }),
 ], m: { h: 640, def: { b1: gm(0), b2: gm(1), b3: gm(2), b4: gm(3), b5: gm(4), b6: gm(5) } } },
]};
