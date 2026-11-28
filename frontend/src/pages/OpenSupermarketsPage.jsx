import { useEffect, useMemo, useState } from "react";
import { Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Card, CardContent, CircularProgress, MenuItem, Stack, TextField, Typography } from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { api } from "../api";
import { useLanguage } from "../context/LanguageContext";

const labels = {
  en: { title: "Explore supermarket data", subtitle: "Browse products, stores, prices, promotions, and data availability from Open Israeli Supermarkets.", usage: "Total API requests", usageDetail: "Requests made by this app since tracking began, including failed requests and feature-list updates. Requests made elsewhere are not included.", usageUnavailable: "Request count unavailable", features: "Available features", results: "Results", run: "Show results", loading: "Loading features…", empty: "Select a feature to get started.", noResults: "No results returned.", optional: "Optional", required: "Required", any: "Default", yes: "Yes", no: "No", array: "Separate values with commas", source: "Data source: Open Israeli Supermarkets", failure: "Could not load supermarket data.", groups: { chains: "Chains", products: "Products & prices", stores: "Stores", analytics: "Price & promotion analysis", health: "Data health", "status-logs": "Processing logs", general: "Service status" } },
  he: { title: "נתוני סופרמרקטים", subtitle: "חיפוש מוצרים, חנויות, מחירים, מבצעים וזמינות נתונים מ־Open Israeli Supermarkets.", usage: "סך בקשות ל־API", usageDetail: "בקשות שנשלחו מהאפליקציה מאז תחילת המעקב, כולל בקשות שנכשלו ועדכוני רשימת האפשרויות. בקשות ממקורות אחרים אינן כלולות.", usageUnavailable: "מספר הבקשות אינו זמין", features: "אפשרויות חיפוש", results: "תוצאות", run: "הצגת תוצאות", loading: "טוען אפשרויות…", empty: "בחרו אפשרות כדי להתחיל.", noResults: "לא התקבלו תוצאות.", optional: "רשות", required: "חובה", any: "ברירת מחדל", yes: "כן", no: "לא", array: "יש להפריד ערכים בפסיקים", source: "מקור הנתונים: Open Israeli Supermarkets", failure: "לא ניתן לטעון נתוני סופרמרקטים.", groups: { chains: "רשתות", products: "מוצרים ומחירים", stores: "חנויות", analytics: "ניתוח מחירים ומבצעים", health: "תקינות הנתונים", "status-logs": "יומני עיבוד", general: "מצב השירות" } },
};
const fieldSchema = (schema) => schema?.anyOf?.find((item) => item.type !== "null") || schema || {};

export default function OpenSupermarketsPage() {
  const { locale, direction } = useLanguage();
  const t = String(locale || "").startsWith("he") ? labels.he : labels.en;
  const [features, setFeatures] = useState([]);
  const [selected, setSelected] = useState(null);
  const [values, setValues] = useState({});
  const [result, setResult] = useState(null);
  const [hasResult, setHasResult] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [usage, setUsage] = useState(null);
  const [productQuery, setProductQuery] = useState("");
  const [city, setCity] = useState("");
  const [priceResults, setPriceResults] = useState(null);
  const [priceBusy, setPriceBusy] = useState(false);
  const [showAllPrices, setShowAllPrices] = useState(false);
  const he = String(locale || "").startsWith("he");
  const groups = useMemo(() => features.reduce((all, feature) => {
    (all[feature.group] ||= []).push(feature);
    return all;
  }, {}), [features]);

  useEffect(() => {
    let active = true;
    const refreshUsage = () => api("/catalog/open-supermarkets/usage")
      .then((response) => { if (active) setUsage(response.data); })
      .catch(() => { if (active) setUsage(null); });
    refreshUsage();
    const interval = setInterval(refreshUsage, 30000);
    api("/catalog/open-supermarkets/features")
      .then((response) => { if (active) setFeatures(response.data); })
      .catch((err) => { if (active) setError(err.message || t.failure); })
      .finally(() => { if (active) { setLoading(false); refreshUsage(); } });
    return () => { active = false; clearInterval(interval); };
  }, []);

  function selectFeature(feature) {
    setSelected(feature);
    setValues({});
    setResult(null);
    setHasResult(false);
    setError("");
  }
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setHasResult(false);
    try {
      const params = {};
      for (const parameter of selected.parameters) {
        const value = values[parameter.name]?.trim();
        if (!value) continue;
        params[parameter.name] = fieldSchema(parameter.schema).type === "array" ? value.split(",").map((part) => part.trim()).filter(Boolean) : value;
      }
      const response = await api("/catalog/open-supermarkets/query", { method: "POST", body: JSON.stringify({ path: selected.path, values: params }) });
      setResult(response.data);
      setHasResult(true);
    } catch (err) { setError(err.message || t.failure); }
    finally {
      setBusy(false);
      api("/catalog/open-supermarkets/usage").then((response) => setUsage(response.data)).catch(() => setUsage(null));
    }
  }
  async function searchPrices(event) {
    event.preventDefault();
    setPriceBusy(true);
    setError("");
    setPriceResults(null);
    setShowAllPrices(false);
    try {
      const params = new URLSearchParams({ q: productQuery.trim(), city: city.trim() });
      const response = await api(`/catalog/open-supermarkets/cheapest?${params}`);
      setPriceResults(response.data);
    } catch (err) { setError(err.message || t.failure); }
    finally {
      setPriceBusy(false);
      api("/catalog/open-supermarkets/usage").then((response) => setUsage(response.data)).catch(() => setUsage(null));
    }
  }

  return (
    <Stack spacing={2} dir={direction}>
      <Box>
        <Typography variant="h5" fontWeight={750}>{t.title}</Typography>
        <Typography color="text.secondary" sx={{ mt: 0.5 }}>{t.subtitle}</Typography>
        <Typography variant="caption"><a href="https://www.openisraelisupermarkets.co.il/documentation" target="_blank" rel="noreferrer">{t.source}</a></Typography>
      </Box>
      {error && <Alert severity="error" onClose={() => setError("")}>{error}</Alert>}
      <Card><CardContent>
        <Typography variant="subtitle2">{t.usage}</Typography>
        <Typography variant="h5" fontWeight={700}>{usage ? usage.total.toLocaleString(locale || undefined) : "—"}</Typography>
        {usage?.startedAt && <Typography variant="caption" color="text.secondary">{String(locale || "").startsWith("he") ? "תחילת המעקב: " : "Tracking since: "}{new Date(usage.startedAt).toLocaleString(locale || undefined)}<br /></Typography>}
        <Typography variant="caption" color="text.secondary">{usage ? t.usageDetail : t.usageUnavailable}</Typography>
      </CardContent></Card>
      <Card><CardContent>
        <Typography variant="h6" fontWeight={700}>{he ? "מצאו מחירים לפי עיר" : "Find prices by city"}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{he ? "חפשו מוצר ובחרו עיר כדי לראות מחירים מדווחים בחנויות." : "Search for a product and city to see reported store prices."}</Typography>
        <Stack component="form" onSubmit={searchPrices} spacing={1.5} sx={{ mt: 2 }}>
          <TextField required size="small" label={he ? "מוצר" : "Product"} value={productQuery} onChange={(e) => setProductQuery(e.target.value)} inputProps={{ minLength: 3, maxLength: 100 }} />
          <TextField required size="small" label={he ? "עיר" : "City"} value={city} onChange={(e) => setCity(e.target.value)} inputProps={{ maxLength: 100 }} />
          <Button type="submit" variant="contained" disabled={priceBusy} sx={{ alignSelf: "flex-start" }}>{priceBusy ? <CircularProgress size={22} color="inherit" /> : (he ? "חיפוש מחירים" : "Find prices")}</Button>
        </Stack>
        {priceResults && <Stack spacing={1.5} sx={{ mt: 2 }}>
          <Typography variant="caption" color="text.secondary">{he ? "מיון לפי המחיר המדווח. המחירים עשויים להתייחס ליחידות שונות, ואינם כוללים בהכרח מבצעים. תאריך העדכון מציין מתי המחיר דווח; יש לאמת בחנות." : "Sorted by reported price. Prices may use different units and may not include promotions. The update date is when the price was reported; verify with the store."}</Typography>
          {(priceResults.truncated || priceResults.failedBatches > 0) && <Alert severity="warning">{he ? "החיפוש חלקי: חלק מהמוצרים לא נבדקו או שלא ניתן היה לטעון את מחיריהם." : "Search is incomplete: some products were not checked or their prices could not be loaded."}</Alert>}
          {!priceResults.results.length && <Typography>{he ? "לא נמצאו מחירים מדווחים בעיר זו." : "No reported prices found in this city."}</Typography>}
          {priceResults.results.slice(0, showAllPrices ? 50 : 5).map((item, index) => <Box key={`${item.barcode}:${item.storeName}:${index}`} sx={{ p: 1.5, border: 1, borderColor: "divider", borderRadius: 2 }}>
            <Stack direction="row" justifyContent="space-between" spacing={1} alignItems="flex-start">
              <Typography fontWeight={700}>{item.name}</Typography>
              <Typography fontWeight={700} sx={{ whiteSpace: "nowrap" }}>₪{item.price.toFixed(2)}</Typography>
            </Stack>
            <Typography variant="body2" sx={{ mt: 0.5 }}>{[item.chainName, item.storeName, item.city, item.address].filter(Boolean).join(" · ")}</Typography>
            <Typography variant="body2" color="text.secondary">{item.pricePer100g != null ? `₪${item.pricePer100g.toFixed(2)} / 100 ${he ? "גרם" : "g"}` : item.otherUnitPrice ? `₪${item.otherUnitPrice.price.toFixed(2)} / ${item.otherUnitPrice.unit}` : (he ? "מחיר ליחידת מידה אינו ידוע" : "Unit price unavailable")}</Typography>
            {item.priceUpdated && <Typography variant="caption" color="text.secondary">{he ? "המחיר עודכן: " : "Price updated: "}{new Date(item.priceUpdated).toLocaleDateString(locale || undefined)}</Typography>}
          </Box>)}
          {priceResults.results.length > 5 && <Button size="small" onClick={() => setShowAllPrices(!showAllPrices)}>{showAllPrices ? (he ? "הצגת פחות" : "Show less") : (he ? "הצגת תוצאות נוספות" : "Show more")}</Button>}
        </Stack>}
      </CardContent></Card>
      <Card><CardContent>
        <Typography variant="h6" fontWeight={700} sx={{ mb: 1 }}>{t.features}</Typography>
        {loading ? <Stack direction="row" spacing={1} alignItems="center"><CircularProgress size={18} /><Typography>{t.loading}</Typography></Stack> : Object.entries(groups).map(([group, items]) => (
          <Accordion key={group} disableGutters elevation={0}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}><Typography fontWeight={650}>{t.groups[group] || group} ({items.length})</Typography></AccordionSummary>
            <AccordionDetails><Stack spacing={0.5}>{items.map((feature) => (
              <Button key={feature.path} disabled={busy} variant={selected?.path === feature.path ? "contained" : "text"} onClick={() => selectFeature(feature)} sx={{ justifyContent: "flex-start", textAlign: "start", textTransform: "none" }}>
                {feature.summary}
              </Button>
            ))}</Stack></AccordionDetails>
          </Accordion>
        ))}
      </CardContent></Card>
      {selected ? <Card><CardContent>
        <Typography variant="h6" fontWeight={700}>{selected.summary}</Typography>
        {selected.description && <Typography color="text.secondary" sx={{ mt: 0.5, whiteSpace: "pre-line" }}>{selected.description}</Typography>}
        <Stack component="form" spacing={2} onSubmit={submit} sx={{ mt: 2 }}>
          {selected.parameters.map((parameter) => {
            const schema = fieldSchema(parameter.schema);
            const isSelect = schema.type === "boolean" || Boolean(schema.enum);
            const options = schema.type === "boolean" ? [{ value: "true", label: t.yes }, { value: "false", label: t.no }] : (schema.enum || []).map((value) => ({ value, label: value }));
            return <TextField key={parameter.name} select={isSelect} fullWidth size="small" required={parameter.required} label={schema.title || parameter.name} value={values[parameter.name] || ""} onChange={(event) => setValues((prev) => ({ ...prev, [parameter.name]: event.target.value }))} type={isSelect ? undefined : schema.type === "integer" || schema.type === "number" ? "number" : "text"} inputProps={isSelect ? undefined : { min: schema.minimum, max: schema.maximum, step: schema.multipleOf || (schema.type === "number" ? "any" : undefined) }} helperText={[parameter.description || parameter.schema?.description, schema.type === "array" ? t.array : "", parameter.required ? t.required : t.optional].filter(Boolean).join(" · ")}>
              {isSelect && [<MenuItem key="default" value="">{t.any}</MenuItem>, ...options.map((option) => <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>)]}
            </TextField>;
          })}
          <Button type="submit" variant="contained" disabled={busy} sx={{ alignSelf: "flex-start" }}>{busy ? <CircularProgress size={22} color="inherit" /> : t.run}</Button>
        </Stack>
        {hasResult && <Box sx={{ mt: 3 }}><Typography variant="subtitle1" fontWeight={700}>{t.results}</Typography><Box component="pre" dir="ltr" sx={{ mt: 1, p: 2, maxHeight: 600, overflow: "auto", bgcolor: "action.hover", borderRadius: 1, fontSize: "0.8rem", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{result == null ? t.noResults : JSON.stringify(result, null, 2)}</Box></Box>}
      </CardContent></Card> : !loading && <Typography color="text.secondary">{t.empty}</Typography>}
    </Stack>
  );
}
