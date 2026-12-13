# RMFS Locate

A standalone Chrome and Edge extension, separate from the fuel reimbursement extension. Version **0.2.8** adds inline location pins after US aircraft registrations on the Flight Schedule Pro calendar. Clicking a pin opens a floating ADS-B Exchange map; the calendar stays open and pins scroll naturally with their rows.

## Features

- Reusable map overlay with translucent controls, rounded corners, and Close/Open tab actions.
- Closer default zoom, blue aircraft icons, and speed/altitude labels beside the aircraft.
- Embedded map controls, aircraft detail panels, and known ad containers hidden; map attribution retained.
- Distance to Rocky Mountain Metro (KBJC) in nautical miles and estimated direct-flight time at current groundspeed.
- Stale or unavailable positions are identified. Time estimates are withheld for stale data, grounded aircraft, or unusable speed/altitude. Estimates assume direct flight and exclude landing; they do not predict the actual route or return time.
- Inline pins restored when FSP rebuilds calendar rows, including its Bryntum scheduler.

The extension changes the local display only. It does not edit reservations or schedules, call FSP APIs, or make additional tracking API requests. The embedded ADS-B Exchange page loads its own map and aircraft data. Cosmetic map changes are restricted to the marked embedded map under FSP; standalone map tabs retain their normal interface.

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

## Verification and limitations

Tested locally in Chrome on a signed-in FSP calendar: inline pins, scrolling out and back, distinct aircraft selection, overlay controls, labels, distance/unavailable states, and visual styling. Distance and time calculations were also checked with known inputs, unit conversions, stale data, and grounded/missing-data cases. A fresh airborne time estimate was tested with controlled inputs but was not observed live. Edge has not been tested locally.

Aircraft outside receiver coverage can have no displayed position. ADS-B Exchange markup changes may require updates to the embedded-map styling or data display. Position and speed are taken from the provider's displayed values and may be rounded.

## Update on Mac
If you cloned the repository into your home folder, run `git -C ~/aircraftlocator pull --ff-only` in Terminal. Then reload the extension and refresh FSP.
