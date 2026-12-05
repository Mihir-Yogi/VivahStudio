# VIVAH WhatsApp assistant — setup guide

What you get:
- **A tap-to-choose menu.** Send **hi** and the bot replies with a menu. Tap **Choose** to see:
  - Today, Tomorrow, Next booking, This week, Next week, Pick a month
  - Free dates, Requests waiting, New messages, Summary

  Each option shows a live preview, e.g. *Tomorrow · Full day: Wedding — Shah family*. Every answer comes with quick buttons (📋 Menu, 🌙 Tomorrow, ⏭️ Next booking…), so you never have to type. Typing a date like *14 feb* still works too.
- **A reminder the evening before every booked day, around 8 PM.** It includes the family, the event, the timings and their phone number. Free days get no message.

Only your own numbers get answers. Anyone else who texts the bot gets no reply.

---

## 1. Create the WhatsApp bot (about 20 minutes, one time)
1. **Meta app:** go to **developers.facebook.com** → *My Apps* → **Create app** → choose **Business** → add the **WhatsApp** product. Log in with the Facebook account that runs your business, or create a Meta Business account when asked.
2. **Phone number for the bot:** in *WhatsApp → API Setup*, add a phone number for the bot.
   - Use a spare SIM. It **must not** already be on the WhatsApp app.
   - Verify it with the SMS code.
   - Copy its **Phone number ID**.
3. **Permanent token:**
   - Open *Business settings → Users → System users* → **Add** → role *Admin*.
   - Click **Add assets** → your app → *Full control*.
   - Click **Generate new token**, choose your app, and tick `whatsapp_business_messaging` and `whatsapp_business_management`.
   - Copy the token and keep it secret.
4. **App secret:** in the app's *Settings → Basic*, copy the **App secret**.

## 2. Tell the website about it
In **Vercel → your project → Settings → Environment Variables**, add the following, then **redeploy**:

| Name | Value |
|---|---|
| `WHATSAPP_TOKEN` | the permanent token from step 1.3 |
| `WHATSAPP_PHONE_ID` | the Phone number ID from step 1.2 |
| `WHATSAPP_APP_SECRET` | the App secret from step 1.4 |
| `WHATSAPP_VERIFY_TOKEN` | any long random word you make up, e.g. `vivah-hook-8k2m4q9x` |
| `WHATSAPP_ADMIN_NUMBERS` | **your** WhatsApp number(s), with country code, digits only, e.g. `919876543210`. Separate several with commas. |
| `CRON_SECRET` | another long random word (Vercel uses it to start the reminders) |
| `WHATSAPP_REMINDER_TEMPLATE` | `booking_reminder` (see step 4) |

## 3. Connect the webhook (how your messages reach the website)
In the Meta app, open *WhatsApp → Configuration → Webhook* → **Edit**:
- **Callback URL:** `https://YOUR-SITE/api/whatsapp/webhook`
- **Verify token:** the same word as `WHATSAPP_VERIFY_TOKEN`

Click **Verify and save**. Then, under *Webhook fields*, **Subscribe** to `messages`.

## 4. Approve the reminder message (so reminders always arrive)
WhatsApp lets a business message you freely only within 24 hours of your last message to it. Outside that window it allows only pre-approved "templates".

Create the template in *WhatsApp Manager → Message templates → Create template*:
- **Category:** Utility · **Name:** `booking_reminder` · **Language:** English
- **Body:** `Reminder: you have a booking tomorrow, {{1}}. {{2}} Reply to this message to see the full details.`
- **Samples:** {{1}} = `Sunday, 6 December 2026`, {{2}} = `Full day: Wedding — Sharma family`
- **Buttons (optional):** add a *Quick reply* button named `📋 Menu`. Tapping it opens the menu.

Approval usually takes minutes to a few hours.

The website tries a normal message first, which is free inside the 24-hour window, and uses the template only when it has to.

## 5. Try it
- Send **hi** from your own WhatsApp to the bot's number. The menu appears; tap **Choose** and pick an option.
- To test a reminder: book tomorrow in the admin calendar, then open **Vercel → Settings → Cron Jobs** and click **Run** next to `/api/cron/reminders`.

---

### Good to know
- **Cost:**
  - Replies to your own questions are free.
  - Reminders are free if you messaged the bot in the last 24 hours. Otherwise each one costs a small Meta "utility" fee, about ₹0.15–0.80; see Meta's current pricing.
- **Timing:** reminders are scheduled for 8 PM India time. On Vercel's free plan the daily job can run up to an hour away from that time. Each booked day is reminded only once.
- **Time zone:** set `STUDIO_TIMEZONE` if the studio isn't in India (default `Asia/Kolkata`).
- **Security:** every message is checked against the App secret, and only your numbers get answers. The reminder link works only with the `CRON_SECRET`.
