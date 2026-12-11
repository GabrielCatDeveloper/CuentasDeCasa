# Privacy policy

Last updated: [[PENDIENTE: fecha de publicación]]

## In short

- **We only keep what's essential to provide the service, and nothing sensitive.** That's two
  things: your **IP address** and a random **identifier**. They let your devices and your home's
  find each other over the internet and pass the accounts between them, like a phone number that's
  only good for calling. With them we don't know your name or what you record.
- Your name, age, income and your homes' accounts **never reach us**: they're only on your devices
  and your home's.
- Everything that is sent leaves your device **encrypted**. Neither the controller nor anyone
  outside your home can read it **in any way**: the keys are only on your devices.
- **We don't use cookies**, analytics, ads or anything from third parties. We don't sell or share
  anything.
- We don't ask for an email or a username.
- From “Your account” you can **download your data** and **delete everything** from this device.

## Who is the controller

[[PENDIENTE: nombre y apellidos o razón social]], tax ID [[PENDIENTE: NIF]], address [[PENDIENTE:
dirección]]. For anything about your data: [[PENDIENTE: correo de contacto]].

## What data is processed and where it is

**On your device** (in the browser's or the app's storage), and nowhere else:

- Your name, your age, whether you work and, if you do, roughly how much you earn a month.
- Your keys: the private one is encrypted with your password. **Your password isn't stored
  anywhere.**
- Your homes' data: their members and roles, expenses, payments, contributions and balances.
- The language you choose, which home you had open and that you've seen the cookie notice.

**On the sync server** (popdata, the controller's) there's only what's needed for your devices to
find each other, and **nothing sensitive**:

- A random identifier for you and for each device, and your public key.
- The packages your devices send to others while those are offline. They're **encrypted on your
  device**; the server doesn't have the key and **can't open them in any way**.
- Your IP address, only while you're connected: to stop abuse and to tell your device which IP the
  internet sees it with (the “STUN” that connects two devices). **It isn't stored**: not in the logs
  or anywhere else.

The controller **doesn't store and can't see** your name, age, income or anything about your homes.

## Why, and on what legal basis

- **To make the app work**: record your home's expenses, split them and sync them between your
  devices and your home's. Basis: performance of the terms of use you accept when you create the
  account (Art. 6(1)(b) GDPR).
- **Your income** is used only to split fairly (by income) the expenses that are split that way.
  **Nobody else sees it, not even your homes' admins**: only the app uses it to work out each
  person's share. It travels encrypted to your home's devices, because everyone's app needs it to do
  the maths, but the app never shows it to anyone. The controller never sees it. [ABOGADO: confirmar
  si basta el art. 6.1.b o hace falta consentimiento expreso para los ingresos]
- **Your age** is used to check that you're 18, or 16 if you're legally emancipated.
- **Your IP** is used to connect your devices and to protect the server from abuse, and is forgotten
  straight away. Basis: the legitimate interest in the service working and being secure (Art.
  6(1)(f) GDPR).

No automated decisions are made about you and no profiles are built.

## Who else sees your data

- **The people in your homes** see your name, your role and what you record in the home. That's what
  the app is for. Nobody sees your income (see above).
- **If the home chooses “Everyone only sees their own”**, nobody, not even admins, sees what the
  others pay; only whoever has to confirm a payment or a contribution sees it. It's on by default
  when splitting by income, because if everyone can see what each person pays, the others' income
  can be worked out. Even so, bear in mind that in a home of **two people** splitting by income,
  someone who knows what they earn, their share and what an expense costs can work out what the
  other person earns: that's maths, not something the app can prevent. In homes of three or more,
  only the others' combined income can be worked out, not each person's.
- **Nobody else.** The sync server only sees encrypted packages.
- If you ask for a beta invitation on **Telegram**, Telegram processes your data under its own
  policy: the controller only receives your Telegram ID to send you the invitation.
- [[PENDIENTE: empresa de alojamiento del servidor y país]], which hosts the sync server as a
  processor.

## How long it is kept

- **On your device**, until you delete it (“Your account” → “Delete everything from this device”) or
  remove the app or your browser data.
- **On the server**: packages until all their recipients collect them, or **7 days** at most; a
  device that doesn't connect for **60 days** stops receiving them; your identifier and public key
  are deleted after **1 year** without use.
- What you shared with your home stays on the other members' devices even if you delete it from
  yours: it's the home's shared account.

## Transfers outside the European Economic Area

None. The sync server and the STUN that connects devices are the controller's own: no third-party
service (not Google's or anyone's) is used to connect your devices. [[PENDIENTE: confirmar que el
servidor está en el EEE; si no, explicarlo aquí]]

## Your rights

You can access, correct, delete and take your data with you, and restrict or object to its use.

- **From the app**, without asking anyone: “Your account” → “Download my data” and “Delete
  everything from this device”.
- **By writing** to [[PENDIENTE: correo de contacto]] for anything on the server. As the server
  doesn't know who you are, we'll ask for your person code to find it.
- If you think your rights aren't being respected, you can complain to the **Spanish Data Protection
  Agency** (www.aepd.es).

## Security

- **End-to-end encryption**: what you share is encrypted on your device (XChaCha20-Poly1305) and
  only your home's devices can open it. Every change is signed (Ed25519), so nobody can impersonate
  you.
- **Not even the controller can read your data**: they don't have the keys and there's no “master
  key”.
- Your private key is stored encrypted with your password. If you lose it and don't have the
  recovery file, **nobody can recover your account**, not even the controller.
- If there were a security breach with a risk to you, the AEPD would be told within 72 hours, and
  you too if the risk were high.

## Children

The app is **only for people aged 18 or over**, or **16 if you're legally emancipated**. Otherwise
an account can't be created.

## What is stored on your device (cookies and similar)

**The app doesn't use cookies or collect any of your data.** There's no analytics or advertising,
and nothing from third parties. We tell you so in a notice the first time you open it.

It stores on your device only what is **strictly necessary for it to work** (your account, your
homes, your language and that you've seen that notice). That never leaves your device and doesn't
need your consent (Art. 22(2) of Spain's LSSI).

## Changes

If this policy changes, the new version will be in the app with its date. If the change is
important, the app will tell you the next time you open it.
