import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import SearchOutlinedIcon from "@mui/icons-material/SearchOutlined";
import ShoppingBasketOutlinedIcon from "@mui/icons-material/ShoppingBasketOutlined";
import StorefrontOutlinedIcon from "@mui/icons-material/StorefrontOutlined";
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Divider,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useEffect, useMemo, useState } from "react";
import { useLanguage } from "../context/LanguageContext";
import {
  deleteShoppingList,
  getLocalities,
  getProductStores,
  getShoppingLists,
  getWizOffers,
  refreshSelectedOffer,
  removeComparisonItem,
  saveSelectedOffer,
  searchWizProducts,
  setListCities,
} from "../services/shoppingListService";

const copy = {
  he: {
    title: "רשימת קניות לפי חנות",
    subtitle: "חפשו מוצר והציגו סניפים בערים שנבחרו.",
    chooseList: "בחירת רשימה",
    removeList: "מחיקת הרשימה",
    confirm: "למחוק את הרשימה?",
    cities: "ערים לחיפוש",
    cityHelp: "בחרו עד 10 ערים. הבחירה נשמרת ברשימה.",
    search: "חיפוש מוצר",
    searchHelp: "הקלידו לפחות 3 תווים.",
    searching: "מחפש…",
    noProducts: "לא נמצאו מוצרים.",
    showMore: "הצגת מוצרים נוספים",
    showLess: "הצגת פחות מוצרים",
    choose: "הצגת חנויות",
    close: "סגירה",
    offers: "חנויות מדווחות",
    storeNote:
      "נתוני הסניפים מ-Open Israeli Supermarkets. המחיר הארצי אינו מחיר לסניף, והרישום אינו מבטיח מלאי.",
    loadQuotes: "הצגת הצעות מחיר מ-WizStore",
    quoteNote: "הצעות אלה נשלפות בנפרד מ-WizStore וצורכות ממכסת הבקשות.",
    add: "הוספה",
    noOffers: "לא נמצאו סניפים מדווחים בערים שנבחרו.",
    noCities: "בחרו ערים לפני חיפוש מחירים.",
    limit: "מוצגות עד 5 חנויות לכל מוצר ועיר; ייתכנו חנויות נוספות.",
    national: "מחיר ארצי",
    cityPrice: "מחיר בערים שנבחרו",
    cityCheckFailed: "לא ניתן לבדוק את כל הערים עבור חלק מהמוצרים. מוצרים אלה נשארו בתוצאות.",
    priceBasisUnknown:
      "נתוני המקור אינם מציינים את יחידת המחיר; יש לוודא את המשקל במוצרים הנמכרים לפי משקל.",
    barcode: "ברקוד",
    storeObserved: "פרטי הסניף נצפו",
    openPromo: "כרגע במבצע",
    shelf: "מחיר רגיל",
    price: "מחיר",
    saved: "מחיר שנשמר",
    asOf: "נכון ליום",
    refreshed: "נבדק",
    refresh: "רענון מחיר",
    refreshFailed: "לא ניתן לרענן את המחיר; המחיר השמור לא השתנה.",
    remove: "הסרה",
    total: "סה״כ הבחירות",
    subtotal: "סה״כ בחנות",
    unknown: "לא ידוע",
    disclaimer:
      "המחיר הוא הצעה שנשמרה לפי נתוני WizStore. משקל האריזה מוצג כאשר הוא זמין מ-PriceIL. תנאי המבצע והמחיר בקופה עשויים להשתנות.",
    source: "מקור: WizStore",
    partial: "חלק מהערים לא הוחזרו:",
    error: "אירעה שגיאה.",
    empty: "אין הצעות ברשימה.",
    loading: "טוען…",
    dates: "המחיר עודכן לפי הנתונים הזמינים",
    setup: "הגדרת הרשימה",
    savedSection: "הבחירות שלי",
    results: "תוצאות חיפוש",
  },
  en: {
    title: "Shopping list by store",
    subtitle:
      "Search for a product and see reported stores in selected cities.",
    chooseList: "Choose list",
    removeList: "Delete list",
    confirm: "Delete this list?",
    cities: "Search cities",
    cityHelp: "Select up to 10 cities. Your choices are saved with this list.",
    search: "Search products",
    searchHelp: "Enter at least 3 characters.",
    searching: "Searching…",
    noProducts: "No products found.",
    showMore: "Show more",
    showLess: "Show less",
    choose: "View stores",
    close: "Close",
    offers: "Reported stores",
    storeNote:
      "Store data: Open Israeli Supermarkets. The national price is not a store price, and a listing does not guarantee stock.",
    loadQuotes: "View WizStore price offers",
    quoteNote:
      "These offers are fetched separately from WizStore and use its request quota.",
    add: "Add to list",
    noOffers: "No reported stores found in the selected cities.",
    noCities: "Choose cities before looking up offers.",
    limit:
      "Up to 5 stores per product and city; other stores may be available.",
    national: "Overall price",
    cityPrice: "Price in selected cities",
    cityCheckFailed: "Some products could not be checked in every selected city and remain in the results.",
    barcode: "Barcode",
    storeObserved: "Store record observed",
    openPromo: "After open promotions",
    shelf: "Shelf price",
    price: "Price",
    saved: "Saved price",
    asOf: "Data as of",
    refreshed: "Checked",
    refresh: "Refresh price",
    refreshFailed: "Could not refresh the price; the saved price was kept.",
    remove: "Remove",
    total: "Total selected offers",
    subtotal: "Store subtotal",
    unknown: "Unknown",
    disclaimer:
      "Saved quotes are reported by WizStore. Package weight is shown when available from PriceIL. Promotion terms and checkout prices may change.",
    source: "Source: WizStore",
    partial: "Some cities could not be searched:",
    error: "Something went wrong.",
    empty: "No offers in this list.",
    loading: "Loading…",
    dates: "Price date based on available data",
    setup: "List settings",
    savedSection: "Your selections",
    results: "Search results",
  },
};
const money = (n) =>
  n != null && Number.isFinite(Number(n)) ? `₪${Number(n).toFixed(2)}` : "—";
const weightDetails = (offer, he) => {
  const grams = offer.weightGrams;
  if (typeof grams !== "number" || !Number.isFinite(grams) || grams <= 0 || typeof offer.price !== "number" || !Number.isFinite(offer.price) || offer.price < 0) return null;
  const formatted = new Intl.NumberFormat(he ? "he-IL" : "en-US", { maximumFractionDigits: 2 }).format(grams);
  return he ? `${formatted} גרם · ${money(offer.price * 100 / grams)} ל-100 גרם` : `${formatted} g · ${money(offer.price * 100 / grams)} per 100 g`;
};
const quotesCacheKey = (code, cityIds) => `city-quotes-v2:${JSON.stringify([code, cityIds])}`;
function readCachedQuotes(code, cityIds) {
  try {
    const quotes = JSON.parse(sessionStorage.getItem(quotesCacheKey(code, cityIds)));
    return Array.isArray(quotes) ? quotes : null;
  } catch {
    return null;
  }
}
function cacheQuotes(code, cityIds, quotes) {
  try {
    sessionStorage.setItem(quotesCacheKey(code, cityIds), JSON.stringify(quotes));
  } catch {
    // Continue without caching if storage is unavailable or full.
  }
}
const storeLabel = (offer) => {
  const storeName = String(offer.storeName || "").toLocaleLowerCase();
  const city = String(offer.city || "").trim().toLocaleLowerCase();
  const cityInName = city && (
    storeName.includes(city) ||
    (city === "ראשון לציון" && /ראשל["״׳']צ/.test(storeName))
  );
  return [offer.chainName, offer.storeName, cityInName ? null : offer.city]
    .filter(Boolean)
    .join(" · ");
};
const byPrice = (field) => (a, b) => {
  const value = (item) =>
    item[field] != null && Number.isFinite(Number(item[field]))
      ? Number(item[field])
      : Infinity;
  return value(a) - value(b);
};
export default function SelectedOffers({ listsVersion, onListDeleted }) {
  const { locale, direction } = useLanguage();
  const he = String(locale || "").startsWith("he");
  const t = he ? copy.he : copy.en;
  const [lists, setLists] = useState([]),
    [selectedId, setSelectedId] = useState(""),
    [localities, setLocalities] = useState([]),
    [query, setQuery] = useState(""),
    [products, setProducts] = useState([]),
    [visibleCount, setVisibleCount] = useState(5),
    [product, setProduct] = useState(null),
    [offers, setOffers] = useState([]),
    [pricedOffers, setPricedOffers] = useState([]),
    [failures, setFailures] = useState([]),
    [busy, setBusy] = useState(false),
    [searching, setSearching] = useState(false),
    [loadingStores, setLoadingStores] = useState(false),
    [usedWizFallback, setUsedWizFallback] = useState(false),
    [lookedUp, setLookedUp] = useState(false),
    [searched, setSearched] = useState(false),
    [cityCheckFailed, setCityCheckFailed] = useState(false),
    [error, setError] = useState("");
  const selected = lists.find((x) => x._id === selectedId);
  const cities = useMemo(
    () =>
      localities.filter((c) => (selected?.selectedCities || []).includes(c.id)),
    [localities, selected],
  );
  const cityIdsKey = JSON.stringify(cities.map((city) => city.id).sort());
  const saved = (selected?.items || []).filter(
    (x) => x.selectionType === "offer" && x.offer,
  );
  const groups = useMemo(() => {
    const m = new Map();
    for (const item of saved) {
      const o = item.offer,
        k = `${o.cityId}:${o.chainKey}:${o.storeId}`;
      if (!m.has(k)) m.set(k, { offer: o, items: [], cents: 0 });
      const g = m.get(k);
      g.items.push(item);
      g.cents += Math.round(Number(o.price) * 100);
    }
    return [...m.values()];
  }, [selected]);
  const replace = (list) =>
    setLists((prev) => prev.map((x) => (x._id === list._id ? list : x)));
  async function run(fn) {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e.message || t.error);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    let active = true;
    Promise.all([getShoppingLists(), getLocalities()])
      .then(([data, loc]) => {
        if (!active) return;
        const own = data.filter((x) => x.name || x.title);
        setLists(own);
        setSelectedId((id) =>
          own.some((x) => x._id === id) ? id : own[0]?._id || "",
        );
        setLocalities(loc.data || []);
      })
      .catch((e) => active && setError(e.message || t.error));
    return () => {
      active = false;
    };
  }, [listsVersion]);
  useEffect(() => {
    const q = query.trim();
    setVisibleCount(5);
    setProducts([]);
    setProduct(null);
    setOffers([]);
    setPricedOffers([]);
    setFailures([]);
    setLookedUp(false);
    setSearched(false);
    setCityCheckFailed(false);
    if ([...q].length < 3) {
      setProducts([]);
      setSearching(false);
      return;
    }
    const controller = new AbortController();
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const r = await searchWizProducts(q, controller.signal);
        if (!controller.signal.aborted) {
          const results = [...(r.data || [])].sort(byPrice("minEffective"));
          const cityIds = JSON.parse(cityIdsKey);
          const checked = await Promise.all(results.slice(0, 2).map(async (item) => {
            if (!cityIds.length) return item;
            try {
              let quotes = readCachedQuotes(item.code, cityIds);
              if (quotes === null) {
                const response = await getWizOffers(item.code, cityIds, controller.signal);
                if (response.data.failedCities?.length) throw new Error("Incomplete city lookup");
                quotes = response.data.offers || [];
                cacheQuotes(item.code, cityIds, quotes);
              }
              if (!quotes.length) return null;
              const cheapest = [...quotes].sort(byPrice("price"))[0];
              return { ...item, minEffective: cheapest.price, weightGrams: cheapest.weightGrams, cityPrice: true };
            } catch {
              if (!controller.signal.aborted) setCityCheckFailed(true);
              return { ...item, minEffective: null };
            }
          }));
          if (controller.signal.aborted) return;
          const filtered = [...checked.filter(Boolean), ...results.slice(2)];
          setProducts(filtered);
          setProduct(filtered[0] || null);
          setSearched(true);
        }
      } catch (e) {
        if (!controller.signal.aborted) setError(e.message || t.error);
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 700);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, cityIdsKey]);
  useEffect(() => {
    if (!product || !cities.length) {
      setLoadingStores(false);
      return;
    }
    const controller = new AbortController();
    const cityIds = cities.map((c) => c.id).sort();
    const cityQuotes = readCachedQuotes(product.code, cityIds);
    if (cityQuotes !== null) {
      setOffers([]);
      setPricedOffers([...cityQuotes].sort(byPrice("price")));
      setFailures([]);
      setUsedWizFallback(true);
      setLookedUp(true);
      setLoadingStores(false);
      return () => controller.abort();
    }
    const cacheKey = `selected-offers-v2:${JSON.stringify([product.code, cityIds])}`;
    try {
      const cached = JSON.parse(sessionStorage.getItem(cacheKey));
      if (cached && Array.isArray(cached.stores) && Array.isArray(cached.quotes)) {
        setOffers(cached.stores);
        setPricedOffers(cached.quotes);
        setFailures([]);
        setUsedWizFallback(cached.usedWizFallback);
        setLookedUp(true);
        setLoadingStores(false);
        return () => controller.abort();
      }
    } catch {
      // Storage may be unavailable or contain invalid data; fetch normally.
    }
    setOffers([]);
    setPricedOffers([]);
    setFailures([]);
    setLookedUp(false);
    setLoadingStores(true);
    setUsedWizFallback(false);
    async function loadStores() {
      try {
        const r = await getProductStores(
          product.code,
          cityIds,
          controller.signal,
        );
        if (controller.signal.aborted) return;
        const stores = r.data.stores || [];
        let priced = [];
        let failed = [];
        setOffers(stores);
        if (!stores.length) {
          setUsedWizFallback(true);
          const quotes = await getWizOffers(
            product.code,
            cityIds,
            controller.signal,
          );
          if (controller.signal.aborted) return;
          priced = [...(quotes.data.offers || [])].sort(byPrice("price"));
          failed = quotes.data.failedCities || [];
          setPricedOffers(priced);
          setFailures(failed);
        }
        if (!failed.length) {
          try {
            sessionStorage.setItem(cacheKey, JSON.stringify({ stores, quotes: priced, usedWizFallback: !stores.length }));
          } catch {
            // Results still work when browser storage is unavailable or full.
          }
        }
        setLookedUp(true);
      } catch (e) {
        if (!controller.signal.aborted) setError(e.message || t.error);
      } finally {
        if (!controller.signal.aborted) setLoadingStores(false);
      }
    }
    loadStores();
    return () => controller.abort();
  }, [product, cities]);
  return (
    <Card component="section" dir={direction} sx={{ overflow: "hidden" }}>
      <CardContent
        sx={{ p: { xs: 2, sm: 3 }, "&:last-child": { pb: { xs: 2, sm: 3 } } }}
      >
        <Stack spacing={3}>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Box
              sx={{
                display: "grid",
                placeItems: "center",
                width: 48,
                height: 48,
                borderRadius: 1.5,
                bgcolor: "action.selected",
                color: "primary.main",
                flexShrink: 0,
              }}
            >
              <ShoppingBasketOutlinedIcon />
            </Box>
            <Box>
              <Typography variant="h6" fontWeight={750} lineHeight={1.25}>
                {t.title}
              </Typography>
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ mt: 0.5 }}
              >
                {t.subtitle}
              </Typography>
            </Box>
          </Stack>
          {error && (
            <Alert severity="error" onClose={() => setError("")}>
              {error}
            </Alert>
          )}
          <Box
            sx={{
              p: { xs: 2, sm: 2.5 },
              border: 1,
              borderColor: "divider",
              borderRadius: 2,
              bgcolor: "action.hover",
            }}
          >
            <Stack spacing={2}>
              <Typography variant="subtitle2" fontWeight={700}>
                {t.setup}
              </Typography>
              {!!lists.length && (
                <TextField
                  select
                  fullWidth
                  size="small"
                  label={t.chooseList}
                  value={selectedId}
                  SelectProps={{ MenuProps: { disableScrollLock: true } }}
                  onChange={(e) => {
                    setSelectedId(e.target.value);
                    setOffers([]);
                    setPricedOffers([]);
                    setProduct(null);
                    setLookedUp(false);
                  }}
                >
                  {lists.map((x) => (
                    <MenuItem key={x._id} value={x._id}>
                      {x.name || x.title}
                    </MenuItem>
                  ))}
                </TextField>
              )}
              {selected && (
                <>
                  <Button
                    color="error"
                    size="small"
                    startIcon={<DeleteOutlineIcon />}
                    sx={{ alignSelf: "flex-start" }}
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm(t.confirm))
                        run(async () => {
                          await deleteShoppingList(selectedId);
                          const rest = lists.filter(
                            (x) => x._id !== selectedId,
                          );
                          setLists(rest);
                          setSelectedId(rest[0]?._id || "");
                          onListDeleted?.();
                        });
                    }}
                  >
                    {t.removeList}
                  </Button>
                  <Autocomplete
                    multiple
                    options={localities}
                    value={cities}
                    disabled={busy}
                    isOptionEqualToValue={(a, b) => a.id === b.id}
                    getOptionDisabled={(o) =>
                      cities.length >= 10 && !cities.some((c) => c.id === o.id)
                    }
                    getOptionLabel={(o) =>
                      he ? o.name : `${o.english} (${o.name})`
                    }
                    filterSelectedOptions
                    onChange={(_, value) =>
                      run(async () => {
                        replace(
                          await setListCities(
                            selectedId,
                            value.map((x) => x.id),
                          ),
                        );
                        setOffers([]);
                        setLookedUp(false);
                      })
                    }
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        size="small"
                        label={t.cities}
                        helperText={t.cityHelp}
                      />
                    )}
                  />
                </>
              )}
            </Stack>
          </Box>
          {selected && (
            <>
              {!!cities.length && (
                <Box>
                  <Stack
                    direction="row"
                    spacing={1}
                    alignItems="center"
                    sx={{ mb: 1.5 }}
                  >
                    <SearchOutlinedIcon color="primary" fontSize="small" />
                    <Typography variant="subtitle1" fontWeight={700}>
                      {t.search}
                    </Typography>
                  </Stack>
                  <TextField
                    fullWidth
                    size="small"
                    label={t.search}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    helperText={t.searchHelp}
                  />
                  {searching && (
                    <Stack
                      direction="row"
                      spacing={1}
                      alignItems="center"
                      role="status"
                      sx={{ mt: 2, color: "text.secondary" }}
                    >
                      <CircularProgress size={16} />
                      <Typography variant="body2">{t.searching}</Typography>
                    </Stack>
                  )}
                  {cityCheckFailed && <Alert severity="warning" sx={{ mt: 2 }}>{t.cityCheckFailed}</Alert>}
                  {searched && !products.length && (
                    <Typography color="text.secondary" sx={{ mt: 2 }}>
                      {t.noProducts}
                    </Typography>
                  )}
                  {!!products.length && (
                    <Typography
                      variant="overline"
                      color="text.secondary"
                      sx={{ display: "block", mt: 2, mb: 0.5, fontWeight: 700 }}
                    >
                      {t.results}
                    </Typography>
                  )}
                  {!!products.length && (
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ display: "block", mb: 1 }}
                    >
                      {t.priceBasisUnknown}
                    </Typography>
                  )}
                  <Stack spacing={1}>
                    {products.slice(0, visibleCount).map((p) => (
                      <Box
                        key={p.code}
                        sx={{
                          border: 1,
                          borderColor:
                            product?.code === p.code
                              ? "primary.main"
                              : "divider",
                          borderRadius: 1.5,
                          p: 1.5,
                          transition: "border-color 180ms ease",
                          "@media (prefers-reduced-motion: reduce)": {
                            transition: "none",
                          },
                        }}
                      >
                        <Stack spacing={1} alignItems="stretch">
                          <Stack
                            direction="row"
                            spacing={1.5}
                            justifyContent="space-between"
                            alignItems="flex-start"
                          >
                            <Typography fontWeight={600}>{p.name}</Typography>
                            {p.minEffective != null && (
                              <Typography
                                variant="body2"
                                fontWeight={700}
                                sx={{
                                  whiteSpace: "nowrap",
                                  fontVariantNumeric: "tabular-nums",
                                }}
                              >
                                {p.cityPrice ? t.cityPrice : t.national}: {money(p.minEffective)}
                                {weightDetails({ price: p.minEffective, weightGrams: p.weightGrams }, he) && <> · {weightDetails({ price: p.minEffective, weightGrams: p.weightGrams }, he)}</>}
                              </Typography>
                            )}
                          </Stack>
                          <Button
                            size="small"
                            variant={
                              product?.code === p.code
                                ? "contained"
                                : "outlined"
                            }
                            sx={{
                              alignSelf: { xs: "stretch", sm: "flex-end" },
                            }}
                            disabled={busy || !cities.length}
                            aria-expanded={product?.code === p.code}
                            endIcon={
                              product?.code === p.code ? (
                                <ExpandLessIcon />
                              ) : (
                                <ExpandMoreIcon />
                              )
                            }
                            onClick={() =>
                              setProduct(product?.code === p.code ? null : p)
                            }
                          >
                            {product?.code === p.code ? t.close : t.choose}
                          </Button>
                        </Stack>
                        {product?.code === p.code && (
                          <Stack
                            spacing={1.5}
                            sx={{
                              mt: 1.5,
                              pt: 1.5,
                              borderTop: 1,
                              borderColor: "divider",
                            }}
                          >
                            {/* <Typography fontWeight={700}>{t.offers}</Typography> */}
                            {/* <Typography variant="caption" color="text.secondary">
                            {t.storeNote}
                          </Typography> */}
                            {/* <Typography variant="caption" color="text.secondary">
                            {t.limit}
                          </Typography> */}
                            {loadingStores && <CircularProgress size={20} />}
                            {!!failures.length && (
                              <Alert severity="warning">
                                {t.partial}{" "}
                                {failures
                                  .map((x) => `${x.city}: ${x.message}`)
                                  .join("; ")}
                              </Alert>
                            )}
                            {lookedUp &&
                              !offers.length &&
                              !pricedOffers.length && (
                                <Typography>{t.noOffers}</Typography>
                              )}
                            {offers.map((o) => (
                              <Stack
                                key={`${o.cityId}:${o.storeId}`}
                                direction={{ xs: "column", sm: "row" }}
                                spacing={1}
                                justifyContent="space-between"
                                alignItems={{ xs: "stretch", sm: "center" }}
                                sx={{
                                  p: 1.5,
                                  borderRadius: 1,
                                  bgcolor: "action.hover",
                                }}
                              >
                                <Box>
                                  <Typography fontWeight={600}>
                                    {storeLabel(o)}
                                  </Typography>
                                </Box>
                              </Stack>
                            ))}
                            {/* <Button
                            size="small"
                            variant="outlined"
                            disabled={busy}
                            onClick={() =>
                              run(async () => {
                                const r = await getWizOffers(
                                  p.code,
                                  cities.map((c) => c.id),
                                );
                                setPricedOffers(
                                  [...(r.data.offers || [])].sort(
                                    byPrice("price"),
                                  ),
                                );
                                setFailures(r.data.failedCities || []);
                              })
                            }
                          >
                            {t.loadQuotes}
                          </Button> */}
                            {/* <Typography variant="caption" color="text.secondary">
                            {t.quoteNote}
                          </Typography> */}
                            {pricedOffers.map((o) => (
                              <Stack
                                key={`${o.cityId}:${o.chainKey}:${o.storeId}`}
                                direction="row"
                                spacing={1}
                                justifyContent="space-between"
                                alignItems="center"
                              >
                                <Typography variant="body2">
                                  {storeLabel(o)} ·{" "}
                                  <Box component="span" sx={{ fontWeight: 700 }}>{money(o.price)}</Box>
                                  {` · ${weightDetails(o, he) || (he ? "משקל לא זמין" : "Weight unavailable")}`}
                                </Typography>
                                <Button
                                  size="small"
                                  variant="contained"
                                  disabled={busy}
                                  onClick={() =>
                                    run(async () => {
                                      replace(
                                        await saveSelectedOffer(selectedId, o),
                                      );
                                      setQuery("");
                                    })
                                  }
                                >
                                  {t.add}
                                </Button>
                              </Stack>
                            ))}
                          </Stack>
                        )}
                      </Box>
                    ))}
                  </Stack>
                  {products.length > 5 && (
                    <Box sx={{ display: "flex", justifyContent: "center" }}>
                      <Button
                        size="small"
                        endIcon={
                          visibleCount < products.length ? (
                            <ExpandMoreIcon />
                          ) : (
                            <ExpandLessIcon />
                          )
                        }
                        onClick={() => {
                          if (visibleCount < products.length) {
                            setVisibleCount(products.length);
                          } else {
                            setVisibleCount(5);
                            if (
                              !products
                                .slice(0, 5)
                                .some((p) => p.code === product?.code)
                            ) {
                              setProduct(null);
                            }
                          }
                        }}
                      >
                        {visibleCount < products.length
                          ? t.showMore
                          : t.showLess}
                      </Button>
                    </Box>
                  )}
                  {!cities.length && (
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ display: "block", mt: 1 }}
                    >
                      {t.noCities}
                    </Typography>
                  )}
                </Box>
              )}
              <Divider />
              <Box>
                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  spacing={1}
                  justifyContent="space-between"
                  alignItems={{ xs: "flex-start", sm: "center" }}
                  sx={{ mb: 2 }}
                >
                  <Stack direction="row" spacing={1} alignItems="center">
                    <StorefrontOutlinedIcon color="primary" fontSize="small" />
                    <Typography variant="subtitle1" fontWeight={700}>
                      {t.savedSection}
                    </Typography>
                  </Stack>
                  <Box
                    sx={{
                      px: 1.5,
                      py: 0.75,
                      borderRadius: 1,
                      bgcolor: "action.selected",
                    }}
                  >
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      component="span"
                    >
                      {t.total}:{" "}
                    </Typography>
                    <Typography
                      component="span"
                      fontWeight={750}
                      color="primary.main"
                      sx={{ fontVariantNumeric: "tabular-nums" }}
                    >
                      {money(groups.reduce((sum, g) => sum + g.cents, 0) / 100)}
                    </Typography>
                  </Box>
                </Stack>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: "block", mb: 2 }}
                >
                  {t.disclaimer}
                </Typography>
                {!saved.length && (
                  <Box
                    sx={{
                      p: 3,
                      textAlign: "center",
                      border: "1px dashed",
                      borderColor: "divider",
                      borderRadius: 1.5,
                      color: "text.secondary",
                    }}
                  >
                    <Typography variant="body2">{t.empty}</Typography>
                  </Box>
                )}
                <Stack spacing={1.5}>
                  {groups.map((g) => (
                    <Box
                      key={`${g.offer.cityId}:${g.offer.chainKey}:${g.offer.storeId}`}
                      sx={{
                        border: 1,
                        borderColor: "divider",
                        borderRadius: 2,
                        overflow: "hidden",
                      }}
                    >
                      <Stack
                        direction={{ xs: "column", sm: "row" }}
                        spacing={0.5}
                        justifyContent="space-between"
                        sx={{ p: 1.5, bgcolor: "action.hover" }}
                      >
                        <Typography fontWeight={700}>
                          {storeLabel(g.offer)}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          {t.subtotal}:{" "}
                          <Box
                            component="span"
                            sx={{
                              color: "text.primary",
                              fontWeight: 700,
                              fontVariantNumeric: "tabular-nums",
                            }}
                          >
                            {money(g.cents / 100)}
                          </Box>
                        </Typography>
                      </Stack>
                      {g.items.map((item) => (
                        <Stack
                          key={item._id}
                          direction={{ xs: "column", sm: "row" }}
                          justifyContent="space-between"
                          alignItems={{ xs: "stretch", sm: "center" }}
                          spacing={1}
                          sx={{
                            p: 1.5,
                            borderTop: 1,
                            borderColor: "divider",
                            transition: "background-color 180ms ease",
                            "&:hover": { bgcolor: "action.hover" },
                            "@media (prefers-reduced-motion: reduce)": {
                              transition: "none",
                            },
                          }}
                        >
                          <Box>
                            <Typography fontWeight={600}>
                              {item.offer.name} · <Box component="span" sx={{ fontWeight: 700 }}>{money(item.offer.price)}</Box>
                              {` · ${weightDetails(item.offer, he) || (he ? "משקל לא זמין" : "Weight unavailable")}`}
                            </Typography>
                            <Typography
                              variant="caption"
                              color="text.secondary"
                            >
                              <a
                                href="https://wizbi.store"
                                target="_blank"
                                rel="noreferrer"
                              >
                                {t.source}
                              </a>
                            </Typography>
                          </Box>
                          <Stack direction="row">
                            <Button
                              size="small"
                              disabled={busy}
                              onClick={() =>
                                run(async () =>
                                  replace(
                                    await refreshSelectedOffer(
                                      selectedId,
                                      item._id,
                                    ),
                                  ),
                                )
                              }
                            >
                              {t.refresh}
                            </Button>
                            <IconButton
                              aria-label={`${t.remove} ${item.offer.name}`}
                              disabled={busy}
                              onClick={() =>
                                run(async () =>
                                  replace(
                                    await removeComparisonItem(
                                      selectedId,
                                      item._id,
                                    ),
                                  ),
                                )
                              }
                            >
                              <DeleteOutlineIcon />
                            </IconButton>
                          </Stack>
                        </Stack>
                      ))}
                    </Box>
                  ))}
                </Stack>
              </Box>
            </>
          )}
          <Typography variant="caption" color="text.secondary">
            <a href="https://wizbi.store" target="_blank" rel="noreferrer">
              {t.source}
            </a>
          </Typography>
        </Stack>
      </CardContent>
    </Card>
  );
}
