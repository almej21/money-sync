# MAX companion for Raspberry Pi

The companion uses a signed-in MAX tab in a dedicated Chromium profile. It exports the displayed billing cycle to an XLSX file, reads it locally, and sends transactions to the Money Sync backend. The MAX password and session stay in Chromium. The companion logs into Money Sync for each import, then logs out.

The backend changes in this repository must be deployed before running the companion. Imports require a household manager account and an existing MAX bank connection. The import endpoint uses the existing bank-sync lock and connection visibility rules. It preserves user-edited descriptions and categories, does not downgrade posted rows to pending, and reports ambiguous matches without importing them. Import identity is based on card, purchase date, merchant, original amount and currency because the MAX workbook has no transaction ID. Changing one of those fields or two identical-looking purchases cannot always be matched correctly. Imports of rows with missing ILS values for foreign-currency pending transactions are rejected until MAX supplies the charge amount.

## Set up on the Pi

1. Install Python 3, venv, and Chromium using the Raspberry Pi's package manager. The Pi must have an active graphical desktop session for Chromium.

   Copy only the `max-companion` folder to the Pi at `~/money-sync/max-companion`; the rest of the repository is not needed on the Pi. For example, from the project root on your development machine, replace `PI_USER` and `PI_HOST` with the Pi's username and hostname or IP address:

   ```sh
   ssh PI_USER@PI_HOST 'mkdir -p ~/money-sync'
   rsync -av --exclude .venv --exclude __pycache__ max-companion/ PI_USER@PI_HOST:~/money-sync/max-companion/
   ```

   Deploy the backend changes separately to the machine or service running Money Sync's backend.

2. On the Pi, create the Python environment:

   ```sh
   cd ~/money-sync/max-companion
   python3 -m venv .venv
   .venv/bin/pip install -r requirements.txt
   ```

3. Launch Chromium with a dedicated profile and a local-only debugging port. Use `chromium` or `chromium-browser` as installed on your Pi:

   ```sh
   chromium --user-data-dir="$HOME/.config/money-sync-max-chrome" --remote-debugging-address=127.0.0.1 --remote-debugging-port=9222 https://www.max.co.il/transaction-details/personal
   ```

   Sign in, complete MAX's challenges, and leave the transaction details tab open. Verify the page displays all desired cards. Do not expose port 9222 to a network: it gives control of the browser session. The dedicated profile is required by recent Chrome versions for command-line remote debugging. MAX may expire the session or ask for a new challenge; the companion logs an error and retries until you sign in again.

4. Create the config file and restrict access:

   ```sh
   mkdir -p ~/.config
   cp example.env ~/.config/money-sync-max.env
   chmod 600 ~/.config/money-sync-max.env
   ```

   Set the Money Sync backend URL, manager email, password, and MAX connection ID. `MONEY_SYNC_URL` is the backend origin, without `/api`. The connection ID is the `_id` of the MAX entry in the household's `bankConnections`, available from the authenticated bank credentials response. Keep this file private: it contains a Money Sync password. Only HTTPS backend URLs are allowed, except loopback HTTP for local development.

5. First run a single test from a shell after loading the config. This imports real transactions into the configured household:

   ```sh
   set -a
   . ~/.config/money-sync-max.env
   set +a
   .venv/bin/python main.py --once
   ```

   Review the import counts and the app's expenses. A nonzero `ambiguous` count means some rows require manual review. Logs contain counts, not transaction contents.

6. Install the user service for automatic operation:

   ```sh
   mkdir -p ~/.config/systemd/user
   cp money-sync-max.service ~/.config/systemd/user/
   systemctl --user daemon-reload
   systemctl --user enable --now money-sync-max.service
   journalctl --user -u money-sync-max.service -f
   ```

   The service file assumes the companion folder is at `~/money-sync/max-companion`. If you put it elsewhere, update `WorkingDirectory` and `ExecStart` in the service file before installing it. Chromium must already be running with the same profile and an authenticated tab. When the selected month is neither the current nor the next Jerusalem calendar month, the companion uses MAX’s month selector to move it to the current month. Verify that MAX’s current or next billing cycle matches your intended period. The companion chooses one random time in each four-hour UTC window, persists its schedule across restarts, and retries a failed attempt every five minutes until that window ends. Consecutive runs may therefore be closer or farther apart than four hours. It only accepts an export whose two transaction sheets have the same period, and whose period is the current or following Jerusalem calendar month; this accommodates a next-month billing cycle but cannot independently prove the MAX page selected the intended cycle.

Run local tests with `.venv/bin/python -m unittest discover -s tests -v` from this directory. The backend MongoDB integration test can be run from the repository root with `MAX_TEST_MONGODB_URI=mongodb://127.0.0.1:27017 node --test backend/test/maxWorkbookMongo.test.js`; it creates and removes a randomly named test database. The Chrome DevTools connection and actual download were verified on the development machine; a Raspberry Pi deployment and MongoDB-backed import still require verification in the target environment.
