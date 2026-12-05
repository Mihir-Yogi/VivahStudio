# VIVAH assistant: Telegram bot + WhatsApp reminders (setup guide)

What you get:
- **A Telegram bot with a tap-to-choose menu.** Send **hi** (or tap **Menu**) and pick:
  - Today, Tomorrow, Next booking, This week, Next week, Pick a month
  - Free dates, Requests waiting, New messages, Summary

  Each option shows a live preview, e.g. *Tomorrow — Full day: Wedding — Shah family*. Every answer has quick buttons, so there is nothing to type. Typing a date like *14 feb* works too.
- **A reminder the evening before every booked day, around 8 PM.** It includes the family, the event, the timings and their phone number. It arrives on Telegram and on his normal WhatsApp. Free days get no message.

Both are free and need no business documents. Only his own Telegram account gets answers; anyone else gets no reply.

---

## 1. Create the Telegram bot (2 minutes)
1. In Telegram, open a chat with **@BotFather** (blue tick).
2. Send `/newbot`. Give it a name (e.g. `VIVAH Assistant`) and a username ending in `bot` (e.g. `vivah_mahendra_bot`).
3. BotFather replies with a **token** like `123456789:AA...`. Keep it secret.

## 2. WhatsApp reminders through CallMeBot (2 minutes)
1. Follow the steps on **callmebot.com → WhatsApp API**: save their number in your phone and send them the activation message they show.
2. They reply on WhatsApp with your **API key** (a number).

## 3. Tell the website
In **Vercel → your project → Settings → Environment Variables**, add these, then **redeploy**:

| Name | Value |
|---|---|
| `TELEGRAM_BOT_TOKEN` | the token from step 1 |
| `CALLMEBOT_PHONE` | his WhatsApp number with country code, e.g. `+919876543210` |
| `CALLMEBOT_APIKEY` | the key from step 2 |
| `CRON_SECRET` | any long random word (Vercel uses it to start the reminders) |

## 4. Connect the bot and add yourself
1. Open **https://YOUR-SITE/api/telegram/connect** once. It should show `"ok": true`.
2. In Telegram, open your bot and send **hi**. It replies with **your Telegram ID**.
3. Add `TELEGRAM_ADMIN_IDS` = that ID in Vercel (several people: separate with commas), then **redeploy**.
4. Send **hi** again: the menu appears.

## 5. Test a reminder
Book tomorrow in the admin calendar, then open **Vercel → Settings → Cron Jobs** and click **Run** next to `/api/cron/reminders`.

---

### Good to know
- **Timing:** reminders are scheduled for 8 PM India time. On Vercel's free plan the daily job can run up to an hour away from that time. Each booked day is reminded only once per channel.
- **Time zone:** set `STUDIO_TIMEZONE` if not in India (default `Asia/Kolkata`).
- **CallMeBot** is a free outside service. It only sends to your own number, and messages can sometimes be delayed. The Telegram reminder is the dependable one.
- **Security:** Telegram signs every update with a secret only this website knows; the reminder link works only with `CRON_SECRET`.
