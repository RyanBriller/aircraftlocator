# RMFS Locate

A standalone Chrome and Edge extension prototype. It adds a Locate shortcut next to US aircraft registrations on the Flight Schedule Pro calendar. Each shortcut opens ADS-B Exchange in a new tab with that registration selected. This does not change FSP or call a tracking API.

## Install on Windows
With Git installed, run in PowerShell:

```powershell
git clone https://github.com/RyanBriller/aircraftlocator.git "$env:USERPROFILE\aircraftlocator"
```

In `chrome://extensions` or `edge://extensions`, enable Developer mode, choose **Load unpacked**, then select the `extension` folder inside `aircraftlocator`. Refresh the FSP calendar. Use only on a school computer where you have permission to install extensions.

## Pull updates
```powershell
git -C "$env:USERPROFILE\aircraftlocator" pull --ff-only
```

Then click **Reload** on RMFS Locate in the browser's Extensions page and refresh FSP. The pull command will not force changes over a diverged local branch. No account is needed to clone the public repository.

Calendar matching was tested with simulated schedules; placement in your signed-in FSP view is not yet verified. Aircraft outside receiver coverage can have no displayed position.
