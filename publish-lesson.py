"""Upload an approved lesson to the existing site using SSH. Default is validation only."""
import argparse,hashlib,json,shlex,secrets,subprocess,sys,io,re
from pathlib import Path
import paramiko
sys.stdout.reconfigure(encoding="utf-8")
base=Path(__file__).resolve().parent
host='106.55.107.129'
server_key='SHA256:uY562Kmb+cy7wK/AIlz2lejmleTWDzBoc8xq6Xb8/4w'
parser=argparse.ArgumentParser()
parser.add_argument('lesson',type=Path)
parser.add_argument('--slug',required=True)
parser.add_argument('--subtitle',required=True)
parser.add_argument('--identity',type=Path)
parser.add_argument('--publish',action='store_true')
args=parser.parse_args()
if not re.fullmatch(r'[a-z0-9][a-z0-9-]{0,59}',args.slug):parser.error('slug 只允许小写字母、数字和连字符')
if not args.subtitle or len(args.subtitle)>120:parser.error('请输入 120 字以内的副标题')
summary=json.loads(subprocess.check_output(['node',str(base/'course-check.cjs'),str(args.lesson)]).decode('utf-8'))
print(summary)
lesson=json.loads(args.lesson.read_text(encoding='utf-8-sig'))
def dump(obj):return (json.dumps(obj,ensure_ascii=False,indent=2)+'\n').encode()
def digest(blob):return hashlib.sha256(blob).hexdigest()
if not args.publish:
 print('校验完成，未连接服务器。')
 sys.exit(0)
if not args.identity:parser.error('发布时需指定本机 SSH 密钥文件路径')
class Pin(paramiko.MissingHostKeyPolicy):
 def missing_host_key(self,client,hostname,key):
  if hostname!=host or key.fingerprint!=server_key:raise RuntimeError('云主机身份已改变，请先核实')
def run(c,cmd):
 _,stdout,stderr=c.exec_command(cmd,timeout=50)
 output=stdout.read().decode()
 err=stderr.read().decode()
 if stdout.channel.recv_exit_status()!=0:raise RuntimeError(err+output)
 return output.strip()
with paramiko.SSHClient() as c:
 c.set_missing_host_key_policy(Pin())
 c.connect(host,username='ubuntu',key_filename=str(args.identity),allow_agent=False,look_for_keys=False,timeout=12,auth_timeout=18)
 current=run(c,'readlink -f /srv/guitar/current')
 if not re.fullmatch('/srv/guitar/releases/[0-9a-z-]+',current):raise RuntimeError('站点结构已改变')
 nonce=secrets.token_hex(6)
 target='/srv/guitar/releases/lesson-'+nonce
 tmp=run(c,'mktemp -d /tmp/lesson.XXXXXXXX')
 if not re.fullmatch(r'/tmp/lesson\.[a-zA-Z0-9]+',tmp):raise RuntimeError('暂存目录异常')
 with c.open_sftp() as sftp:
  with sftp.open(current+'/lessons/index.json','rb') as f:old=f.read()
  catalog=json.loads(old)
  if catalog['format']!='xianxu-catalog-1':raise RuntimeError('目录版本已变化')
  prev=next((item for item in catalog['courses'] if item['slug']==args.slug),None)
  version=prev['version']+1 if prev else 1
  item=dict(slug=args.slug,title=summary['title'],version=version,subtitle=args.subtitle)
  catalog['courses']=[item]+[x for x in catalog['courses'] if x['slug']!=args.slug]
  for name,blob in (('lesson',dump(lesson)),('index',dump(catalog))):
   sftp.putfo(io.BytesIO(blob),tmp+'/'+name)
 slug=args.slug
 script=f"""set -eu
exec 9>/run/lock/guitar-lesson.lock
flock -x 9
test "$(readlink -f /srv/guitar/current)" = "{current}"
cd {tmp}
echo "{digest(old)}  {current}/lessons/index.json" | sha256sum -c -
echo "{digest(dump(lesson))}  lesson" | sha256sum -c -
echo "{digest(dump(catalog))}  index" | sha256sum -c -
test ! -e {target}
cp -a {current} {target}
install -m644 lesson {target}/lessons/{slug}.json
install -m644 index {target}/lessons/index.json
ln -s {target} /srv/guitar/.new-{nonce}
mv -T /srv/guitar/.new-{nonce} /srv/guitar/current
verify() {{
 curl -fsS --max-time 12 --connect-to {host}:443:127.0.0.1:443 https://{host}/guitar/lessons/$1.json -o received && cmp received "$2"
}}
if ! verify index index || ! verify {slug} lesson; then
 test "$(readlink /srv/guitar/current)" = "{target}"
 ln -s {current} /srv/guitar/.old-{nonce}
 mv -T /srv/guitar/.old-{nonce} /srv/guitar/current
 exit 1
fi
echo previous={current}
echo active={target}
"""
 print(run(c,'sudo -n bash -c '+shlex.quote(script)))
 print(f'https://{host}/guitar/?lesson={slug}')
