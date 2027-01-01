# Contacts · SemaTrail 0.7.0 · NetWasm.UI

[Try it live](https://sematrail.com/live/?lang=en) · [Integrate in my app](https://sematrail.com/implementations) · [Edit with Studio](https://sematrail.com/implementations#studio) · [Contribute](https://sematrail.com/community)

[Contacts source](https://github.com/ValdtechSSO/SemaTrail/blob/main/website/contacts/README.md) · [NetWasm kit 0.1.0-preview.4](https://github.com/ValdtechSSO/DnetInteractiveAssistance.SDK/releases/download/v0.1.0-preview.4/SemaTrail.NetWasm-0.1.0-preview.4.zip) · [Studio 0.1.0-preview.1](https://github.com/ValdtechSSO/SemaTrail.Studio/releases/download/v0.1.0-preview.1/SemaTrail.Studio-portable-0.1.0-preview.1.zip)

[Español](README.es.md)

Use a fresh directory, Bash, Git, curl, unzip, shasum, .NET SDK 11.0.1xx and ASP.NET Core Runtime 10. Run these commands from the extracted example. The first build downloads public dependencies from GitHub and NuGet.org. Dnet controls are built separately under their own terms. For the source ZIP run `shasum -a 256 -c SHA256SUMS`.

```bash
curl -fL 'https://github.com/ValdtechSSO/DnetInteractiveAssistance.SDK/releases/download/v0.1.0-preview.4/SemaTrail.NetWasm-0.1.0-preview.4.zip' -o kit.zip
echo '721f7fee4889cace69ac16944f5695537c12ae41eff04888b6133446e3e1f289  kit.zip' | shasum -a 256 -c -
unzip -q kit.zip -d kit
(cd kit && shasum -a 256 -c SHA256SUMS && bash get-controls.sh)
bash build-reference.sh "$PWD/kit"
ASPNETCORE_URLS=http://127.0.0.1:5469 dotnet artifacts/reference/Reference.dll
```

Open `http://127.0.0.1:5469/live/?lang=en`. Open help and ask “How do I create a contact?”. The button should light up. Click it, enter a fictional name and email, press Tab after each and save. Reload with `role=reader` appended with `&` and check that creation is unavailable. The local example uses text only. Reloading resets contacts.

[Connect](Client/Program.cs) · [WebSocket and permissions](Public/LiveDemo.cs) · [Guide selection](StudioBridge/StudioBridge.cs) · [New contact](Client/App.nwui#L58) · [Name](Client/App.nwui#L172) · [Email](Client/App.nwui#L173) · [Save](Client/App.cs#L193) · [Search and filters](Client/App.nwui#L64) · [Favorites](Client/App.nwui#L76)

The demo opens Contacts with the official widget. Select the orange help icon and ask “How do I create an employee?” The guide points to the menu and the fields in the side panel. You can also add customers and items, sort columns, search and edit. Use sample data. Reloading restores the original records.

Choose **Use custom panel** to switch views without losing the records in this tab. Choose **Use official widget** to switch back. On the site, narration starts off. The speaker uses an available local voice. The official widget uses the SDK voice and dictation controls. [An adapter](Client/BrowserVoice.cs) connects them to the device voices. To dictate, select the microphone and confirm the TinyASR download. Review the draft before sending it. The guide receives the submitted question and audio stays on the device.

The app uses the DnetNetWasmUI Modern theme in SemaTrail colors. [The grid and side panel](Client/DirectoryGrid.cs) use `BlgGrid` and `DnetFloatingPanel` within `DesktopLayout`. The standalone download runs in text mode and fetches the theme at build time.

## Studio

Unzip the portable editor, run `bash start.sh --empty` in that directory with ASP.NET Core 11 and sign in as `editor` with the temporary password printed locally. Import `contacts.json`, edit the first instruction in both languages and move email above name. Validate, simulate, then choose text only. To try the change in your own host, follow the selection and rollback steps in the example. [contacts.json](StudioBridge/projects/contacts.json)

Check the Studio ZIP with SHA-256 `cf51d5b0e17e702436f3fc69ad3d9bedcc944b4da61f93dfe83bb836c32b27a4`. Before starting the example host, export `TRAIL_STATE="$HOME/.local/share/sematrail-reference"` in the host terminal. Keep the state outside the web root. Take the candidate ID A before editing and B after editing. In another Bash terminal in the example directory run the following, adjusting the Studio port if necessary.

```bash
export TRAIL_APP=contacts TRAIL_STATE="$HOME/.local/share/sematrail-reference"
export STUDIO_URL=http://127.0.0.1:5278 STUDIO_USER=editor
read -rsp 'Temporary Studio password ' STUDIO_PASSWORD && echo
export STUDIO_PASSWORD
bridge() { dotnet artifacts/reference/Reference.dll "$@"; }
read -rp 'Candidate A ' A
bridge stage "$A" && bridge select "$A"
# Edit in Studio, choose text only, then copy B.
read -rp 'Candidate B ' B
bridge stage "$B" && bridge select "$B"
unset STUDIO_PASSWORD
```

Open a new tab to see B and compare it with a tab opened under A. Roll back with `bridge select "$A"` and reload. The editor can be offline. Rebuild for a changed application contract. See [the extended walkthrough in Spanish](STUDIO.md) for Projects, shared editing and failure tests.

[Licenses](THIRD_PARTY.md) · [Source and documentation](LICENSING.md)
