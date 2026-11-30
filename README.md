# CSV Viewer Simple

A minimal Chrome/Brave extension for looking at CSV files. Drop a file onto the viewer tab — straight from the downloads page, the downloads bubble or Finder — and it shows up as a table.

No permissions, no network requests, no dependencies.

## Features

- Drag and drop, or pick a file with **Open file**
- Delimiter auto-detection: comma, semicolon, tab, pipe
- Quoted fields, escaped quotes and multi-line cells
- Click a column header to sort (ascending → descending → original order)
- Filter rows by substring
- Lazy row rendering for large files
- Light, grey and black themes

## Install

1. Clone this repository.
2. Open `chrome://extensions` (or `brave://extensions`) and enable **Developer mode**.
3. Click **Load unpacked** and select the repository folder.
4. Click the extension's toolbar icon to open the viewer.

## Limits

The whole file is read into memory and parsed on the main thread. Files up to roughly 50 MB are comfortable; much larger ones will freeze the tab while parsing.

The first row is always treated as the header.

## Privacy

Files are parsed locally in the viewer tab and never leave your machine. The only thing stored is your theme choice.

## License

[MIT](LICENSE)
