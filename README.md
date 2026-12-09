<h1 align="center">MyGold</h1>

<p align="center">A dark-themed terminal that tracks precious and industrial metal prices alongside gemstone estimates.</p>

## Screenshots

<p align="center">
  <img src="docs/img/market.svg" alt="MyGold market dashboard" width="800">
</p>

<p align="center">
  <img src="docs/img/diamond.svg" alt="MyGold diamond calculator" width="800">
</p>

## Features

- Live price cards and table for gold, silver, platinum, palladium, copper, aluminium, nickel, zinc and USD/TRY
- Asset detail charts with line, area, candlestick and OHLC views, SMA, Bollinger Bands and RSI
- Diamond calculator with carat, colour, clarity, cut, certificate and natural/lab estimates
- Unit and purity converter for gram, ounce, kilogram and tola at 24, 22, 18 and 14 carat
- Price alarms, drag-and-drop watchlist and 2-4 asset comparison with correlation and period returns
- Turkish and English interface, TRY/USD display, three themes and `Alt+1`-`Alt+7` screen shortcuts
- Demo mode without keys, encrypted provider-key storage on the server, Electron desktop build

## Installation

Build and run from source:

```bash
git clone https://github.com/colgecen/MyGold.git
cd MyGold
./mygold --install
```

`--install` is a one-time step that lets you type `mygold` (no `./`) to open the build menu:

```bash
mygold
```

Prebuilt binaries are available on the [Releases](https://github.com/colgecen/MyGold/releases) page.

## Usage

Run the app straight from source (press `Ctrl+C` to stop):

```bash
./mygold
```

The launcher starts the local API and the web client and opens `http://localhost:5173` in your browser. Use `Alt+1` to `Alt+7` for the main screens, `/` to search, and `?` for the shortcut dialog; theme, language, currency and provider keys are changed from the Settings screen. MyGold keeps prices in memory only, while an enabled watchlist, alarms and preferences are stored in the browser's local storage.

## License

This project is licensed under the [MIT](LICENSE) license.
