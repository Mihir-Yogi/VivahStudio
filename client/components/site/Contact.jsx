'use client';
/* "Ask us anything" — a simple contact form for questions that aren't a date booking yet.
   Messages go to the admin (Bookings → Requests), marked MESSAGE. Phone, email and
   WhatsApp beside it come from the admin (Contact tab). */
import {useState} from 'react';
import {EVENTS} from '@vivah/shared';
import {api} from '@/lib/api';
import {contactWays} from '@/lib/profile';

const isEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);

export default function Contact({profile}) {
  const direct = contactWays(profile).filter(w => ['wa', 'call', 'mail'].includes(w.k));
  const [state, setState] = useState({step: 'form', err: '', name: ''});
  async function send(e) {
    e.preventDefault();
    const f = e.currentTarget, v = Object.fromEntries([...new FormData(f)].map(([k, x]) => [k, String(x).trim()]));
    if (!f.checkValidity()) { f.reportValidity(); return; }
    if (!isEmail(v.contact) && v.contact.replace(/\D/g, '').length < 7) return setState(s => ({...s, err: 'Please enter an email address or a phone number we can reach.'}));
    if (v.message.length < 10) return setState(s => ({...s, err: 'Please write a little more so we can help.'}));
    setState(s => ({...s, step: 'sending', err: ''}));
    try {
      await api('/messages', {method: 'POST', body: v});
      setState({step: 'sent', err: '', name: v.name.split(/\s+/)[0]});
    } catch (x) {
      setState(s => ({...s, step: 'form', err: x.status && x.status < 500 ? x.message : 'Something went wrong — please try again in a moment.'}));
    }
  }

  return (
    <section id="contact" aria-labelledby="contactTitle">
      <div className="ct-wrap">
        <div className="ct-intro">
          <p className="g-kick">VIVAH — CONTACT</p>
          <h2 id="contactTitle">Ask me<br />anything.</h2>
          <p className="cp-txt">Packages, travel, an idea for your shoot — send a note and I’ll get back to you. Already know your date? <a href="#booking">Check the calendar</a>.</p>
          {direct.length > 0 && (
            <ul className="ct-direct">
              {direct.map(w => (
                <li key={w.k}><span>{w.label.toUpperCase()}</span>
                  <a href={w.href} {...(w.ext ? {target: '_blank', rel: 'noopener noreferrer'} : {})}>{w.k === 'wa' ? 'Message on WhatsApp' : w.text}</a></li>
              ))}
            </ul>
          )}
        </div>
        <div className="ct-panel" aria-live="polite">
          {state.step === 'sent' ? (
            <div className="cp-ok">
              <svg viewBox="0 0 54 54" aria-hidden="true"><circle cx="27" cy="27" r="25" /><path d="M16 28l7.5 7.5L39 20" /></svg>
              <h3 className="cp-date">Thank you, {state.name}.</h3>
              <p className="cp-txt">Your message has reached me. I&apos;ll reply soon on the email or phone number you gave.</p>
              <button className="pill" type="button" onClick={() => setState({step: 'form', err: '', name: ''})}>SEND ANOTHER MESSAGE</button>
            </div>
          ) : (
            <form className="cp-form" onSubmit={send} noValidate>
              <div className="f2">
                <label>Your name<input name="name" required maxLength={80} autoComplete="name" /></label>
                <label>Email or phone<input name="contact" required maxLength={120} autoComplete="email" inputMode="email" /></label>
              </div>
              <label>Celebration <i>(optional)</i><select name="event" defaultValue=""><option value="">Choose…</option>{EVENTS.map(e => <option key={e}>{e}</option>)}</select></label>
              <label>Your message<textarea name="message" rows={5} required minLength={10} maxLength={1000} /></label>
              {/* left empty by people; bots fill it in */}
              <input className="rv-hp" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
              {state.err && <p className="cp-err" role="alert">{state.err}</p>}
              <button className="pill solid cp-send" type="submit" disabled={state.step === 'sending'}>{state.step === 'sending' ? 'SENDING…' : 'SEND MESSAGE  →'}</button>
              <p className="cp-fine">We only use your details to reply. See our <a href="/privacy">privacy policy</a>.</p>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
