# Silence the Violence EC

A static website for Silence the Violence EC, a youth-led gun violence prevention organization in Ellicott City, Maryland.

## Open locally

```bash
cd ~/Desktop/silence-the-violence-ec
python3 -m http.server 8765
```

Then open [http://127.0.0.1:8765](http://127.0.0.1:8765).

Use a local server. Opening `index.html` as a file will block the map and directory data.

## Pages

- Home, with the organization’s photos and the news stories that started the work
- Risk map, with a county report that includes a local reading of the published figures and the services listed for that county
- Resource directory, filterable by county
- Board, with cropped headshots of the three co-founders
- About
- Our work, including the Karma for Cara Foundation microgrant and the Marylanders to Prevent Gun Violence partnership
- Contact

## Data

County firearm figures come from the CDC Mapping Injury, Overdose, and Violence county dataset. A county report also shows Census population estimates, Census SAIPE 2024 income and poverty estimates, a local reading of the published counts, and the directory services listed for that county. ZIP codes are matched to counties with the Census Bureau 2020 ZIP Code Tabulation Area file. Resource links were checked against official organization or government pages, including the Maryland Association of Behavioral Health Authorities county directory.
