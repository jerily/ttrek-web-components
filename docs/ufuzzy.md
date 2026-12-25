# Filter a list by name

uFuzzy matches a search phrase against a list of strings already available in the browser. Use it when someone needs to narrow a list as they type, such as finding a project by part of its name or with a small typo. A short list that people can scan usually needs no filter. If the records span several pages, load every page you want to search.

Declare `ufuzzy` in `assetBundles` and pass the module URL from `asset resolve ufuzzy` to your page. Create one matcher and reuse it for each input change. The example enables single-typo matching, so typing `wrokshop` finds “Garden Workshop.”

```js
const { uFuzzy } = await import(moduleUrl);
const filter = new uFuzzy({ intraMode: 1 });
const names = ["Garden Workshop", "Daily Planner", "Shop Inventory"];

function matchingNames(query) {
  if (!query.trim()) return names;
  const indices = filter.filter(names, query) ?? [];
  return indices.map(index => names[index]);
}
```

The indices follow the original list order. Use them to show the matching rows or links. Fetching and caching the list belong to the calling page.
