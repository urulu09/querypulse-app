// Scripted terminal scenarios. Each step lists regexes that complete it and the
// output to print. `out` / file contents may be functions of { step, lang, cmd }.
// `solution` is used by the test script to prove each scenario is completable.

const SUDO = '(?:sudo )?';
const r = (src) => new RegExp('^' + SUDO + src + '$');

const DF = (pct, used, avail) =>
  `Filesystem      Size  Used Avail Use% Mounted on\n/dev/root        20G  ${used}  ${avail}  ${pct} /\ntmpfs           2.0G     0  2.0G   0% /dev/shm\n/dev/sda15      105M  6.1M   99M   6% /boot/efi`;

const PS = (miner) =>
  `USER       PID %CPU %MEM COMMAND\n` +
  (miner ? `www-data  4242 99.1  3.2 python3 /tmp/.cache/miner.py --threads 8\n` : '') +
  `postgres   912  2.3  8.1 postgres: writer process\nroot       801  0.7  1.9 /usr/bin/node /srv/api/server.js\nroot         1  0.0  0.3 /sbin/init`;

const NGINX_CONF = (fixed) =>
  `server {\n    server_name querypulse.local;\n    listen 80${fixed ? ';' : ''}\n    root /var/www/html;\n    location / {\n        try_files $uri $uri/ =404;\n    }\n}`;

export const SCENARIOS = [
  {
    id: 'disk-full',
    host: 'web-01',
    title: { es: 'Disco lleno', en: 'Disk full' },
    intro: {
      es: 'Alerta a las 3:00: la web devuelve errores 500 y la app no puede escribir. Sospechas que el disco está lleno.',
      en: '3 AM alert: the site returns 500 errors and the app cannot write. You suspect the disk is full.',
    },
    files: {
      '/var/log/app.log': '[2026-11-29 02:59:58] ERROR write failed: No space left on device\n…(18 GB más / 18 GB more)…',
      '/var/log/syslog': 'Nov 29 03:00:01 web-01 CRON[2211]: (root) CMD (logrotate)',
      '/var/log/nginx/access.log': '10.0.0.4 - - [29/Nov/2026:03:00:02] "GET / HTTP/1.1" 500 182',
      '/etc/hostname': 'web-01',
    },
    steps: [
      {
        goal: { es: 'Comprueba el uso del disco en formato legible.', en: 'Check disk usage in human-readable form.' },
        hint: { es: 'df -h', en: 'df -h' },
        accept: [r('df( -h| -hT| -Th)?( /)?')],
        out: DF('98%', '19G', '412M'),
      },
      {
        goal: { es: 'Averigua qué ocupa tanto dentro de /var/log.', en: 'Find out what is taking up space inside /var/log.' },
        hint: { es: 'du -sh /var/log/*', en: 'du -sh /var/log/*' },
        accept: [r('du (-[a-z]+ )*/var/log(/\\*?)?( \\| sort.*)?'), r('ls -[a-zA-Z]*l[a-zA-Z]* /var/log/?')],
        out: (c) =>
          `${c.step >= 3 ? '0' : '18G'}\t/var/log/app.log\n24M\t/var/log/nginx\n1.1M\t/var/log/syslog`,
      },
      {
        goal: {
          es: 'Vacía app.log SIN borrarlo: la app lo tiene abierto y con rm no se liberaría el espacio.',
          en: 'Empty app.log WITHOUT deleting it: the app holds it open, so rm would not free the space.',
        },
        hint: { es: 'truncate -s 0 /var/log/app.log', en: 'truncate -s 0 /var/log/app.log' },
        accept: [
          r('truncate -s ?0 (/var/log/)?app\\.log'),
          r(':? ?> ?(/var/log/)?app\\.log'),
          r('cat /dev/null > ?(/var/log/)?app\\.log'),
          r('echo (-n )?(""|\'\')? ?> ?(/var/log/)?app\\.log'),
        ],
        out: '',
      },
      {
        goal: { es: 'Verifica que se ha liberado espacio.', en: 'Verify that space has been freed.' },
        hint: { es: 'df -h otra vez', en: 'df -h again' },
        accept: [r('df( -h| -hT| -Th)?( /)?')],
        out: DF('8%', '1.5G', '18G'),
      },
    ],
    commands: [
      {
        re: new RegExp('^' + SUDO + 'rm (-[a-z]+ )*(/var/log/)?app\\.log$'),
        out: {
          es: '(simulado) Cuidado: la app tiene app.log abierto. Si lo borras con rm, el espacio NO se libera\nhasta reiniciar el proceso. Mejor vacíalo: truncate -s 0 /var/log/app.log',
          en: '(simulated) Careful: the app has app.log open. Deleting it with rm does NOT free the space\nuntil the process restarts. Empty it instead: truncate -s 0 /var/log/app.log',
        },
      },
    ],
    solution: ['df -h', 'du -sh /var/log/*', 'truncate -s 0 /var/log/app.log', 'df -h'],
  },

  {
    id: 'cpu-hog',
    host: 'api-01',
    title: { es: 'CPU al 100%', en: 'CPU at 100%' },
    intro: {
      es: 'La API va lentísima y la carga del servidor está por las nubes. Algo se está comiendo la CPU.',
      en: 'The API is painfully slow and server load is through the roof. Something is eating the CPU.',
    },
    files: { '/tmp/.cache/miner.py': '# ??? nadie sabe quién puso esto / nobody knows who put this here' },
    steps: [
      {
        goal: { es: 'Encuentra el proceso que más CPU consume.', en: 'Find the process using the most CPU.' },
        hint: { es: 'ps aux --sort=-%cpu   (o top)', en: 'ps aux --sort=-%cpu   (or top)' },
        accept: [r('(top|htop)( -\\S+)*'), r('ps( \\S+)*')],
        out: (c) => PS(c.step < 2),
      },
      {
        goal: { es: 'Termina ese proceso usando su PID.', en: 'Kill that process using its PID.' },
        hint: { es: 'kill 4242   (si se resiste: kill -9 4242)', en: 'kill 4242   (if it resists: kill -9 4242)' },
        accept: [r('kill( -(9|15|KILL|TERM|SIGKILL|SIGTERM)| -s \\w+)? 4242'), r('pkill( -9)? -f miner(\\.py)?')],
        out: '',
      },
      {
        goal: { es: 'Comprueba que ha desaparecido.', en: 'Check that it is gone.' },
        hint: { es: 'ps aux --sort=-%cpu', en: 'ps aux --sort=-%cpu' },
        accept: [r('(top|htop)( -\\S+)*'), r('ps( \\S+)*'), r('pgrep( -\\S+)* \\S+')],
        out: PS(false),
      },
    ],
    commands: [
      {
        re: /^(sudo )?uptime$/,
        out: (c) => ` 03:12:44 up 41 days,  2:03,  1 user,  load average: ${c.step >= 2 ? '0.41, 2.10, 5.87' : '7.92, 7.85, 7.60'}`,
      },
      {
        re: /^(sudo )?kill( -\S+)* \d+$/,
        out: {
          es: '(simulado) Ese PID no es el culpable: matarlo tiraría un servicio sano. Revisa la columna %CPU.',
          en: '(simulated) That PID is not the culprit: killing it would take down a healthy service. Check the %CPU column.',
        },
      },
      { re: /^(sudo )?pgrep( -\S+)* \S+$/, out: '4242' },
    ],
    solution: ['ps aux --sort=-%cpu', 'kill -9 4242', 'ps aux'],
  },

  {
    id: 'nginx-down',
    host: 'web-02',
    title: { es: 'Nginx caído', en: 'Nginx is down' },
    intro: {
      es: 'Un compañero editó la configuración de nginx antes de irse. Ahora la web no carga.',
      en: 'A teammate edited the nginx config before leaving. Now the site does not load.',
    },
    files: {
      '/etc/nginx/sites-enabled/default': (c) => NGINX_CONF(c.step >= 3),
      '/etc/nginx/nginx.conf': 'user www-data;\nworker_processes auto;\ninclude /etc/nginx/sites-enabled/*;',
    },
    steps: [
      {
        goal: { es: 'Mira el estado del servicio nginx.', en: 'Check the status of the nginx service.' },
        hint: { es: 'systemctl status nginx', en: 'systemctl status nginx' },
        accept: [r('systemctl status nginx(\\.service)?'), r('service nginx status')],
        out: (c) =>
          c.step >= 4
            ? '● nginx.service - A high performance web server\n     Active: active (running) since Sun 2026-11-29 03:20:11 UTC'
            : '● nginx.service - A high performance web server\n     Active: failed (Result: exit-code) since Sun 2026-11-29 02:41:07 UTC\n    Process: 1882 ExecStartPre=/usr/sbin/nginx -t (code=exited, status=1/FAILURE)',
      },
      {
        goal: { es: 'Valida la configuración para ver el error exacto.', en: 'Test the configuration to see the exact error.' },
        hint: { es: 'nginx -t', en: 'nginx -t' },
        accept: [r('nginx -t')],
        out: (c) =>
          c.step >= 3
            ? 'nginx: the configuration file /etc/nginx/nginx.conf syntax is ok\nnginx: configuration file /etc/nginx/nginx.conf test is successful'
            : 'nginx: [emerg] directive "listen" is not terminated by ";" in /etc/nginx/sites-enabled/default:3\nnginx: configuration file /etc/nginx/nginx.conf test failed',
      },
      {
        goal: {
          es: 'Corrige la línea 3 de /etc/nginx/sites-enabled/default (falta un ;).',
          en: 'Fix line 3 of /etc/nginx/sites-enabled/default (a ; is missing).',
        },
        hint: {
          es: "sed -i 's/listen 80$/listen 80;/' /etc/nginx/sites-enabled/default   (o nano <archivo>)",
          en: "sed -i 's/listen 80$/listen 80;/' /etc/nginx/sites-enabled/default   (or nano <file>)",
        },
        accept: [r('(nano|vim?) /etc/nginx/sites-enabled/default'), r('sed -i .*;.* /etc/nginx/sites-enabled/default')],
        out: (c) =>
          /^(sudo )?sed/.test(c.cmd)
            ? ''
            : {
                es: '(editor simulado) línea 3: «listen 80» → «listen 80;»  · guardado',
                en: '(simulated editor) line 3: "listen 80" → "listen 80;"  · saved',
              },
      },
      {
        goal: { es: 'Reinicia nginx.', en: 'Restart nginx.' },
        hint: { es: 'systemctl restart nginx', en: 'systemctl restart nginx' },
        accept: [r('systemctl (restart|start|reload) nginx(\\.service)?'), r('service nginx (restart|start|reload)')],
        out: '',
      },
      {
        goal: { es: 'Comprueba que la web responde.', en: 'Check that the site responds.' },
        hint: { es: 'curl -I localhost', en: 'curl -I localhost' },
        accept: [r('curl( -\\S+)* (https?://)?(localhost|127\\.0\\.0\\.1)(:80)?/?')],
        out: 'HTTP/1.1 200 OK\nServer: nginx/1.24.0\nContent-Type: text/html\nContent-Length: 612',
      },
    ],
    commands: [
      {
        re: /^(sudo )?(systemctl (restart|start|reload) nginx(\.service)?|service nginx (restart|start|reload))$/,
        out: 'Job for nginx.service failed because the control process exited with error code.\nSee "systemctl status nginx.service" and "journalctl -xeu nginx.service" for details.',
      },
      {
        re: /^(sudo )?journalctl( -\S+)*( -u)? nginx(\.service)?( -\S+)*$/,
        out: 'Nov 29 02:41:07 web-02 nginx[1882]: nginx: [emerg] directive "listen" is not terminated by ";" in /etc/nginx/sites-enabled/default:3',
      },
      {
        re: /^(sudo )?curl( -\S+)* (https?:\/\/)?(localhost|127\.0\.0\.1)/,
        out: 'curl: (7) Failed to connect to localhost port 80 after 0 ms: Connection refused',
      },
    ],
    solution: [
      'systemctl status nginx',
      'nginx -t',
      "sudo sed -i 's/listen 80$/listen 80;/' /etc/nginx/sites-enabled/default",
      'sudo systemctl restart nginx',
      'curl -I localhost',
    ],
  },

  {
    id: 'permissions',
    host: 'ci-runner',
    user: 'deploy',
    cwd: '/home/deploy/app',
    title: { es: 'Permission denied', en: 'Permission denied' },
    intro: {
      es: 'El pipeline de CI falla al lanzar el script de despliegue. Vamos a ver por qué.',
      en: 'The CI pipeline fails when it launches the deploy script. Let us find out why.',
    },
    files: {
      '/home/deploy/app/deploy.sh': '#!/usr/bin/env bash\nset -euo pipefail\necho "Building image..."\ndocker build -t querypulse/api .\necho "Done"',
      '/home/deploy/app/Dockerfile': 'FROM node:22-alpine\nCOPY . /app\nCMD ["node", "/app/server.js"]',
      '/home/deploy/app/server.js': 'require("http").createServer((q, s) => s.end("ok")).listen(8080);',
    },
    steps: [
      {
        goal: { es: 'Ejecuta el script: ./deploy.sh', en: 'Run the script: ./deploy.sh' },
        hint: { es: './deploy.sh', en: './deploy.sh' },
        accept: [/^\.\/deploy\.sh$/],
        out: 'bash: ./deploy.sh: Permission denied',
      },
      {
        goal: { es: 'Mira los permisos de los archivos.', en: 'Look at the file permissions.' },
        hint: { es: 'ls -l', en: 'ls -l' },
        accept: [/^ls -[a-zA-Z]*l[a-zA-Z]*( \S+)?$/],
        out: (c) =>
          `total 12\n-rw-r--r-- 1 deploy deploy   77 Nov 29 03:30 Dockerfile\n${c.step >= 3 ? '-rwxr-xr-x' : '-rw-r--r--'} 1 deploy deploy  121 Nov 29 03:30 deploy.sh\n-rw-r--r-- 1 deploy deploy   69 Nov 29 03:30 server.js`,
      },
      {
        goal: { es: 'Dale permiso de ejecución a deploy.sh.', en: 'Give deploy.sh execute permission.' },
        hint: { es: 'chmod +x deploy.sh', en: 'chmod +x deploy.sh' },
        accept: [r('chmod ([ua]?\\+x|[0-7]?[57][0-7][0-7]) (\\./)?deploy\\.sh')],
        out: '',
      },
      {
        goal: { es: 'Vuelve a ejecutarlo.', en: 'Run it again.' },
        hint: { es: './deploy.sh', en: './deploy.sh' },
        accept: [/^\.\/deploy\.sh$/],
        out: 'Building image...\n[+] Building 8.4s (7/7) FINISHED\n => => naming to docker.io/querypulse/api\nDone',
      },
    ],
    commands: [
      {
        re: /^(sudo )?(ba)?sh (\.\/)?deploy\.sh$/,
        out: {
          es: '(simulado) Así funcionaría, pero el pipeline ejecuta ./deploy.sh directamente. Arregla los permisos.',
          en: '(simulated) That would work, but the pipeline runs ./deploy.sh directly. Fix the permissions.',
        },
      },
      {
        re: /^(sudo )?chmod 777 /,
        out: {
          es: '(simulado) 777 da escritura a cualquiera: mala práctica. Prueba chmod +x o 755.',
          en: '(simulated) 777 lets anyone write: bad practice. Try chmod +x or 755.',
        },
      },
    ],
    solution: ['./deploy.sh', 'ls -l', 'chmod +x deploy.sh', './deploy.sh'],
  },

  {
    id: 'docker-port',
    host: 'app-03',
    title: { es: 'Contenedor que no arranca', en: 'Container will not start' },
    intro: {
      es: 'El contenedor «api» se cayó tras un reinicio y no vuelve. Investiga con Docker.',
      en: 'The "api" container died after a restart and will not come back. Investigate with Docker.',
    },
    files: { '/root/old-api.js': 'require("http").createServer(() => {}).listen(8080);' },
    steps: [
      {
        goal: { es: 'Lista TODOS los contenedores, también los parados.', en: 'List ALL containers, including stopped ones.' },
        hint: { es: 'docker ps -a', en: 'docker ps -a' },
        accept: [r('docker (ps|container ls) (-a|--all)')],
        out: (c) =>
          `CONTAINER ID   IMAGE                  STATUS                      PORTS                    NAMES\n3f9c1a2b7d4e   querypulse/api:2.3     ${c.step >= 5 ? 'Up 4 seconds               0.0.0.0:8080->8080/tcp' : 'Exited (1) 6 minutes ago                            '}   api\n8b21e0c4f9aa   redis:7                Up 2 hours                  6379/tcp                 cache`,
      },
      {
        goal: { es: 'Lee los logs del contenedor api.', en: 'Read the logs of the api container.' },
        hint: { es: 'docker logs api', en: 'docker logs api' },
        accept: [r('docker (container )?logs( -\\S+| --tail \\d+)* api')],
        out: 'Server starting on :8080\nError: listen EADDRINUSE: address already in use :::8080\n    at Server.setupListenHandle [as _listen2] (node:net:1908:16)',
      },
      {
        goal: { es: 'Averigua qué proceso ocupa el puerto 8080.', en: 'Find out which process holds port 8080.' },
        hint: { es: 'lsof -i :8080   (o ss -ltnp)', en: 'lsof -i :8080   (or ss -ltnp)' },
        accept: [r('lsof( -\\S+)* -i ?(tcp)?:8080'), r('ss -[a-z]+( .*)?'), r('netstat -[a-z]+( .*)?')],
        out: 'COMMAND PID USER   FD   TYPE DEVICE SIZE/OFF NODE NAME\nnode    777 root   21u  IPv6  31337      0t0  TCP *:8080 (LISTEN)',
      },
      {
        goal: { es: 'Libera el puerto terminando ese proceso viejo.', en: 'Free the port by killing that old process.' },
        hint: { es: 'kill 777', en: 'kill 777' },
        accept: [r('kill( -(9|15|KILL|TERM)| -s \\w+)? 777'), r('fuser -k 8080/tcp')],
        out: '',
      },
      {
        goal: { es: 'Arranca de nuevo el contenedor api.', en: 'Start the api container again.' },
        hint: { es: 'docker start api', en: 'docker start api' },
        accept: [r('docker (container )?(start|restart) api')],
        out: 'api',
      },
    ],
    commands: [
      {
        re: /^(sudo )?docker (ps|container ls)$/,
        out: (c) =>
          'CONTAINER ID   IMAGE                STATUS         PORTS                    NAMES\n' +
          (c.step >= 5 ? '3f9c1a2b7d4e   querypulse/api:2.3   Up 4 seconds   0.0.0.0:8080->8080/tcp   api\n' : '') +
          '8b21e0c4f9aa   redis:7              Up 2 hours     6379/tcp                 cache',
      },
      {
        re: /^(sudo )?docker (container )?(start|restart) api$/,
        out: 'Error response from daemon: driver failed programming external connectivity on endpoint api:\nBind for 0.0.0.0:8080 failed: port is already allocated',
      },
    ],
    solution: ['docker ps -a', 'docker logs api', 'lsof -i :8080', 'kill 777', 'docker start api'],
  },
];
