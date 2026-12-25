## DevOps 3. Configuration
**What:** the settings that are different in each environment. The code is the same. The settings are not.
**Why:** a production address inside the code will one day be used in a test.

### Steps

1. List all settings: name, type, example, secret or not, owner.
2. Keep normal settings in Git, one file for each environment. Keep secrets in the secret manager.
3. Check all settings when the app starts (src/config.ts).
4. Change settings by PR, like code. Release them slowly, like code.
5. Print the **names** of the settings at start, never the secret values.
**You produce:** a settings table and one file per environment.

### Example

| Setting | Local | Staging | Production | Secret? |
|---|---|---|---|---|
| DATABASE_URL | localhost | staging-db | prod-db | Yes |
| PAYMENT_API_KEY | fake | Test key | Live key | Yes |
| HOLD_MINUTES | 1 | 15 | 15 | No |
| LOG_LEVEL | debug | info | info | No |

If you have normal servers (VMs), a tool like Ansible gives all of them the same settings. You can run it again and again. It changes only what is different:

**ops/site.yml**

```
- name: RoomBook web servers
  hosts: web
  become: true
  serial: 1                      # one server at a time
  tasks:
    - name: Install Nginx
      ansible.builtin.package:
        name: nginx
        state: present

    - name: Copy the site config
      ansible.builtin.template:
        src: roombook.conf.j2
        dest: /etc/nginx/conf.d/roombook.conf
        mode: '0644'
      notify: Reload Nginx

    - name: Check the config before we use it
      ansible.builtin.command: nginx -t
      changed_when: false
  handlers:
    - name: Reload Nginx
      ansible.builtin.service:
        name: nginx
        state: reloaded
```

See the changes first, without making them: `ansible-playbook -i staging site.yml --check --diff`.

### Problems and fixes

| Problem | Fix |
|---|---|
| `if (env === 'production')` in many places of the code | One setting for each behaviour, for example EMAIL_ENABLED |
| Someone changed a server by hand, and only that server is strange | All changes from Git. Run the check each night and look for differences |
| A new setting exists in staging, and nobody added it in production | The app stops at start with a clear message, before it gets traffic |

### Done when
- No environment address in the code
- Every setting is in the table
- Settings change only by PR

AI-STEP: ai-d-conf
