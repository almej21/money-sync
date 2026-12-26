import { keyframes } from "@emotion/react";
import AddIcon from "@mui/icons-material/Add";
import CloseIcon from "@mui/icons-material/Close";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";
import {
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Skeleton,
  Stack,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import { useEffect, useRef, useState } from "react";
import AppSnackbar from "../components/AppSnackbar";
import AppTextField from "../components/AppTextField";
import GenericModal from "../components/GenericModal";
import LiquidGlassContainer from "../components/LiquidGlassContainer";
import ShoppingListCard from "../components/ShoppingListCard";
import { useLanguage } from "../context/LanguageContext";
import { getHouseholdOverview } from "../services/householdService";
import {
  createShoppingList,
  deleteShoppingList,
  getShoppingLists,
  toggleShoppingListItem,
  updateShoppingList,
} from "../services/shoppingListService";

const newItemGlow = keyframes`
  0%, 100% { box-shadow: 0 0 0 0 transparent; }
  20%, 55% { box-shadow: 0 0 0 3px rgba(25, 118, 210, 0.45), 0 0 16px rgba(25, 118, 210, 0.4); }
`;

function getDefaultListTitle() {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, "0");
  const minutes = String(now.getMinutes()).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${hours}:${minutes} - ${day}.${month}`;
}

export default function ShoppingListsPage() {
  const { t, direction, locale } = useLanguage();
  const isRtl =
    direction === "rtl" ||
    String(locale || "")
      .toLowerCase()
      .startsWith("he") ||
    (typeof document !== "undefined" &&
      document?.documentElement?.dir === "rtl");
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const [lists, setLists] = useState([]);
  const [isLoadingLists, setIsLoadingLists] = useState(true);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newListTitle, setNewListTitle] = useState(getDefaultListTitle);
  const [newListItems, setNewListItems] = useState([
    { description: "", quantity: 1 },
  ]);
  const [errorMessage, setErrorMessage] = useState("");
  const [pendingDeleteList, setPendingDeleteList] = useState(null);
  const [isDeletingList, setIsDeletingList] = useState(false);
  const [editingListId, setEditingListId] = useState("");
  const [editingListTitle, setEditingListTitle] = useState("");
  const [editingItems, setEditingItems] = useState([]);
  const [initialEditingValues, setInitialEditingValues] = useState(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [expandedNoteEditorKey, setExpandedNoteEditorKey] = useState("");
  const [noteDrafts, setNoteDrafts] = useState({});
  const [isSavingNote, setIsSavingNote] = useState(false);
  const [expandedLists, setExpandedLists] = useState({});
  const listsRef = useRef([]);
  const mutationsRef = useRef({ pending: 0, generation: 0 });
  const nextItemRowId = useRef(0);
  const compactInputHeight = "calc(var(--app-outlined-input-min-height) * 0.8)";

  async function load() {
    setIsLoadingLists(true);
    try {
      const data = await getShoppingLists();
      setLists(data);
    } catch (error) {
      setErrorMessage(error?.message || "Failed to load shopping lists");
    } finally {
      setIsLoadingLists(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    listsRef.current = lists;
  }, [lists]);

  const expandedListIds = Object.keys(expandedLists)
    .filter((id) => expandedLists[id])
    .sort()
    .join(",");

  useEffect(() => {
    if (!expandedListIds) return undefined;

    let stopped = false;
    let timer;
    let cycle = 0;
    const expandedIds = new Set(expandedListIds.split(","));

    async function refresh() {
      const currentCycle = ++cycle;
      clearTimeout(timer);
      if (document.visibilityState !== "visible") return;

      let shouldContinue = true;
      try {
        const household = await getHouseholdOverview();
        if (
          stopped ||
          currentCycle !== cycle ||
          document.visibilityState !== "visible"
        )
          return;
        if (
          !Array.isArray(household.members) ||
          household.members.length <= 1
        ) {
          shouldContinue = false;
          return;
        }

        const generation = mutationsRef.current.generation;
        if (mutationsRef.current.pending) return;
        const latest = await getShoppingLists();
        if (
          stopped ||
          currentCycle !== cycle ||
          document.visibilityState !== "visible" ||
          mutationsRef.current.pending ||
          mutationsRef.current.generation !== generation
        )
          return;

        const latestById = new Map(
          latest.map((list) => [String(list._id), list]),
        );
        setLists((previous) =>
          previous.flatMap((list) => {
            const id = String(list._id);
            if (!expandedIds.has(id)) return [list];
            const updated = latestById.get(id);
            return updated ? [updated] : [];
          }),
        );
      } catch {
        // A later refresh will retry; keep the currently displayed lists.
      } finally {
        if (
          !stopped &&
          currentCycle === cycle &&
          shouldContinue &&
          document.visibilityState === "visible"
        ) {
          timer = setTimeout(refresh, 5000);
        }
      }
    }

    function onVisibilityChange() {
      if (document.visibilityState === "visible") refresh();
      else {
        cycle += 1;
        clearTimeout(timer);
      }
    }

    document.addEventListener("visibilitychange", onVisibilityChange);
    refresh();
    return () => {
      stopped = true;
      cycle += 1;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [expandedListIds]);

  async function runListMutation(action) {
    mutationsRef.current.pending += 1;
    mutationsRef.current.generation += 1;
    try {
      return await action();
    } finally {
      mutationsRef.current.pending -= 1;
      mutationsRef.current.generation += 1;
    }
  }

  function openCreateModal() {
    setNewListTitle(getDefaultListTitle());
    setNewListItems([{ description: "", quantity: 1 }]);
    setIsCreateModalOpen(true);
  }

  function closeCreateModal() {
    setIsCreateModalOpen(false);
  }

  function onItemChange(index, value) {
    setNewListItems((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], description: value };
      return next;
    });
  }

  function onItemQuantityChange(index, value) {
    const parsed = Number(value);
    const safe = Number.isFinite(parsed)
      ? Math.max(1, Math.min(100, parsed))
      : 1;
    setNewListItems((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], quantity: safe };
      return next;
    });
  }

  function incrementItemQuantity(index) {
    const current = Number(newListItems[index]?.quantity || 1);
    onItemQuantityChange(index, Math.min(100, current + 1));
  }

  function decrementItemQuantity(index) {
    const current = Number(newListItems[index]?.quantity || 1);
    onItemQuantityChange(index, Math.max(1, current - 1));
  }

  function addItemRow() {
    const rowKey = `new-${++nextItemRowId.current}`;
    setNewListItems((prev) => [
      { description: "", quantity: 1, rowKey, isNew: true },
      ...prev,
    ]);
  }

  function removeItemRow(index) {
    setNewListItems((prev) => {
      if (prev.length <= 1) return [{ description: "", quantity: 1 }];
      return prev.filter((_, itemIndex) => itemIndex !== index);
    });
  }

  function startEditingList(list) {
    if (!list?._id) return;
    const items =
      Array.isArray(list.items) && list.items.length
        ? list.items.map((item) => ({
            _id: item._id,
            description: String(item.description || item.text || "").trim(),
            quantity: Number(item.quantity || 1),
            note: String(item.note || "").trim(),
            completed: Boolean(item.completed),
          }))
        : [{ description: "", quantity: 1, completed: false }];
    const title = String(list.title || "").trim();
    setEditingListId(String(list._id));
    setEditingListTitle(title);
    setEditingItems(items);
    setInitialEditingValues({ title, items });
    setExpandedNoteEditorKey("");
  }

  function cancelEditingList() {
    if (isSavingEdit) return;
    setEditingListId("");
    setEditingListTitle("");
    setEditingItems([]);
    setInitialEditingValues(null);
  }

  function onEditItemChange(index, value) {
    setEditingItems((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], description: value };
      return next;
    });
  }

  function onEditItemQuantityChange(index, value) {
    const parsed = Number(value);
    const safe = Number.isFinite(parsed)
      ? Math.max(1, Math.min(100, parsed))
      : 1;
    setEditingItems((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], quantity: safe };
      return next;
    });
  }

  function incrementEditItemQuantity(index) {
    const current = Number(editingItems[index]?.quantity || 1);
    onEditItemQuantityChange(index, Math.min(100, current + 1));
  }

  function decrementEditItemQuantity(index) {
    const current = Number(editingItems[index]?.quantity || 1);
    onEditItemQuantityChange(index, Math.max(1, current - 1));
  }

  function addEditItemRow() {
    const rowKey = `new-${++nextItemRowId.current}`;
    setEditingItems((prev) => [
      { description: "", quantity: 1, completed: false, rowKey, isNew: true },
      ...prev,
    ]);
  }

  const hasEditingChanges =
    initialEditingValues !== null &&
    JSON.stringify({ title: editingListTitle, items: editingItems }) !==
      JSON.stringify(initialEditingValues);

  function removeEditItemRow(index) {
    setEditingItems((prev) => {
      if (prev.length <= 1)
        return [{ description: "", quantity: 1, completed: false }];
      return prev.filter((_, itemIndex) => itemIndex !== index);
    });
  }

  async function createList(e) {
    e.preventDefault();
    const title = String(newListTitle || "").trim() || getDefaultListTitle();
    const normalizedItems = newListItems
      .map((item) => ({
        description: String(item?.description || "").trim(),
        quantity: Math.max(1, Math.min(100, Number(item?.quantity || 1))),
      }))
      .filter((item) => item.description);

    await runListMutation(() =>
      createShoppingList({
        title,
        items: normalizedItems,
      }),
    );

    closeCreateModal();
    load();
  }

  async function toggleItem(listId, itemId) {
    const previousLists = listsRef.current;

    setLists((prev) =>
      prev.map((list) => {
        if (list._id !== listId) return list;
        return {
          ...list,
          items: list.items.map((item) =>
            item._id === itemId
              ? { ...item, completed: !item.completed }
              : item,
          ),
        };
      }),
    );

    try {
      const updated = await runListMutation(() =>
        toggleShoppingListItem(listId, itemId),
      );
      setLists((prev) =>
        prev.map((list) => (list._id === updated._id ? updated : list)),
      );
    } catch (error) {
      setLists(previousLists);
      setErrorMessage(error?.message || "Failed to update item");
    }
  }

  function openDeleteConfirmation(list) {
    setPendingDeleteList(list || null);
  }

  function isListExpanded(listId) {
    const key = String(listId || "").trim();
    if (!key) return false;
    if (!Object.hasOwn(expandedLists, key)) return false;
    return Boolean(expandedLists[key]);
  }

  function toggleListExpanded(listId) {
    const key = String(listId || "").trim();
    if (!key) return;
    setExpandedLists((prev) => ({
      ...prev,
      [key]: !isListExpanded(key),
    }));
  }

  function closeDeleteConfirmation() {
    if (isDeletingList) return;
    setPendingDeleteList(null);
  }

  async function confirmDeleteList() {
    const listId = String(pendingDeleteList?._id || "").trim();
    if (!listId) return;

    setIsDeletingList(true);
    try {
      await runListMutation(() => deleteShoppingList(listId));
      setLists((prev) => prev.filter((list) => list._id !== listId));
      setPendingDeleteList(null);
    } catch (error) {
      setErrorMessage(error?.message || "Failed to delete list");
    } finally {
      setIsDeletingList(false);
    }
  }

  async function saveEditedList(e) {
    e.preventDefault();
    const listId = String(editingListId || "").trim();
    if (!listId) return;

    const title =
      String(editingListTitle || "").trim() || getDefaultListTitle();
    const normalizedItems = editingItems
      .map((item) => ({
        _id: item?._id,
        description: String(item?.description || "").trim(),
        quantity: Math.max(1, Math.min(100, Number(item?.quantity || 1))),
        note: String(item?.note || "").trim(),
        completed: Boolean(item?.completed),
      }))
      .filter((item) => item.description);

    setIsSavingEdit(true);
    try {
      const updated = await runListMutation(() =>
        updateShoppingList(listId, {
          title,
          items: normalizedItems,
        }),
      );
      setLists((prev) =>
        prev.map((list) => (list._id === updated._id ? updated : list)),
      );
      setEditingListId("");
      setEditingListTitle("");
      setEditingItems([]);
      setInitialEditingValues(null);
    } catch (error) {
      setErrorMessage(error?.message || "Failed to update list");
    } finally {
      setIsSavingEdit(false);
    }
  }

  function getItemNoteEditorKey(listId, itemId) {
    return `${String(listId || "").trim()}::${String(itemId || "").trim()}`;
  }

  function getDraftNoteValue(listId, item) {
    const key = getItemNoteEditorKey(listId, item?._id);
    if (Object.hasOwn(noteDrafts, key)) {
      return noteDrafts[key];
    }
    return String(item?.note || "");
  }

  function onNoteDraftChange(listId, itemId, value) {
    const key = getItemNoteEditorKey(listId, itemId);
    setNoteDrafts((prev) => ({ ...prev, [key]: value }));
  }

  async function saveItemNote(list, item) {
    const listId = String(list?._id || "").trim();
    const itemId = String(item?._id || "").trim();
    if (!listId || !itemId) return;

    const key = getItemNoteEditorKey(listId, itemId);
    const nextNote = String(getDraftNoteValue(listId, item)).trim();
    const currentNote = String(item?.note || "").trim();
    if (nextNote === currentNote) return;

    const nextItems = (Array.isArray(list?.items) ? list.items : []).map(
      (listItem) => {
        if (String(listItem?._id || "") !== itemId) return listItem;
        return { ...listItem, note: nextNote };
      },
    );

    setIsSavingNote(true);
    try {
      const updated = await runListMutation(() =>
        updateShoppingList(listId, { items: nextItems }),
      );
      setLists((prev) =>
        prev.map((existing) =>
          String(existing?._id || "") === listId ? updated : existing,
        ),
      );
      setNoteDrafts((prev) => ({ ...prev, [key]: nextNote }));
    } catch (error) {
      setErrorMessage(error?.message || t("failedSaveItemNote"));
    } finally {
      setIsSavingNote(false);
    }
  }

  return (
    <Stack spacing={2}>
      {isLoadingLists
        ? Array.from({ length: 2 }).map((_, index) => (
            <Card key={`shopping-list-skeleton-${index}`}>
              <CardContent
                sx={{
                  px: 1,
                  py: 1.25,
                  "&:last-child": { pb: 1.25 },
                }}
              >
                <Box
                  sx={{
                    display: "grid",
                    gridTemplateColumns: "1fr 116px",
                    alignItems: "center",
                    columnGap: 1,
                  }}
                >
                  <Stack direction="row" alignItems="baseline" spacing={0.75}>
                    <Skeleton variant="text" width={120} height={34} />
                    <Skeleton variant="text" width={72} height={18} />
                  </Stack>
                  <Box
                    sx={{
                      display: "flex",
                      flexDirection: "row",
                      direction: "ltr",
                      alignItems: "center",
                      justifyContent: "flex-end",
                      columnGap: 0.8,
                      width: 116,
                    }}
                  >
                    {isRtl ? (
                      <>
                        <Box sx={{ width: 32, height: 32 }}>
                          <Skeleton variant="rounded" width={32} height={32} />
                        </Box>
                        <Box sx={{ width: 32, height: 32 }}>
                          <Skeleton variant="rounded" width={32} height={32} />
                        </Box>
                        <Box sx={{ width: 32, height: 32 }}>
                          <Skeleton variant="rounded" width={32} height={32} />
                        </Box>
                      </>
                    ) : (
                      <>
                        <Box sx={{ width: 32, height: 32 }}>
                          <Skeleton variant="rounded" width={32} height={32} />
                        </Box>
                        <Box sx={{ width: 32, height: 32 }}>
                          <Skeleton variant="rounded" width={32} height={32} />
                        </Box>
                        <Box sx={{ width: 32, height: 32 }}>
                          <Skeleton variant="rounded" width={32} height={32} />
                        </Box>
                      </>
                    )}
                  </Box>
                </Box>
              </CardContent>
            </Card>
          ))
        : lists.map((list) => (
            <ShoppingListCard
              key={list._id}
              list={list}
              isExpanded={isListExpanded(list._id)}
              onToggleExpanded={() => toggleListExpanded(list._id)}
              onEdit={() => startEditingList(list)}
              isEditing={editingListId === String(list._id)}
              editDisabled={Boolean(editingListId) || isSavingNote}
              editor={
                editingListId === String(list._id) ? (
                  <Box component="form" onSubmit={saveEditedList}>
                    <Stack spacing={1.5}>
                      <AppTextField
                        value={editingListTitle}
                        onChange={(e) => setEditingListTitle(e.target.value)}
                        label={t("title")}
                        inputHeight={compactInputHeight}
                        disabled={isSavingEdit}
                        fullWidth
                      />
                      <Stack
                        direction="row"
                        useFlexGap
                        spacing={1}
                        sx={{
                          gap: 1,
                          pb: 1,
                        }}
                      >
                        <Button
                          type="button"
                          variant="outlined"
                          onClick={cancelEditingList}
                          startIcon={<CloseIcon />}
                          disabled={isSavingEdit}
                          fullWidth
                        >
                          {t("cancel")}
                        </Button>
                        <Button
                          type="submit"
                          variant="contained"
                          disabled={isSavingEdit || !hasEditingChanges}
                          startIcon={
                            isSavingEdit ? undefined : <SaveOutlinedIcon />
                          }
                          fullWidth
                        >
                          {isSavingEdit ? (
                            <Stack
                              direction="row"
                              spacing={1}
                              alignItems="center"
                            >
                              <CircularProgress size={16} color="inherit" />
                              <span>{t("loading")}</span>
                            </Stack>
                          ) : (
                            t("save")
                          )}
                        </Button>
                      </Stack>
                      <Box
                        sx={{
                          display: "flex",
                          justifyContent: "center",
                          mt: 1,
                        }}
                      >
                        <Button
                          type="button"
                          onClick={addEditItemRow}
                          startIcon={<AddIcon />}
                        >
                          {t("newItemButton")}
                        </Button>
                      </Box>
                      <Stack useFlexGap sx={{ rowGap: 1 }}>
                        {editingItems.map((item, index) => {
                          return (
                            <Stack
                              key={`edit-item-${item.rowKey || item._id || "empty"}`}
                              direction="row"
                              useFlexGap
                              sx={{
                                gap: 0.5,
                                borderRadius: 1,
                                ...(item.isNew && {
                                  "& .MuiOutlinedInput-root, & .new-item-quantity":
                                    {
                                      animation: `${newItemGlow} 2.5s ease-out`,
                                      "@media (prefers-reduced-motion: reduce)":
                                        { animation: "none" },
                                    },
                                }),
                              }}
                            >
                              <AppTextField
                                value={item.description}
                                onChange={(e) =>
                                  onEditItemChange(index, e.target.value)
                                }
                                label={t("itemName")}
                                inputHeight={compactInputHeight}
                                InputLabelProps={{ shrink: true }}
                                placeholder={t("sampleMilk")}
                                fullWidth
                              />
                              {isMobile ? (
                                <Box
                                  className="new-item-quantity"
                                  sx={{
                                    width: 104,
                                    height: compactInputHeight,
                                    minHeight: compactInputHeight,
                                    boxSizing: "border-box",
                                    bgcolor: "background.default",
                                    border: "1px solid",
                                    borderColor: "primary.light",
                                    borderRadius: (muiTheme) =>
                                      `${muiTheme.shape.borderRadius}px`,
                                    display: "flex",
                                    flexDirection: "row-reverse",
                                    alignItems: "center",
                                    justifyContent: "space-between",
                                    px: 1,
                                  }}
                                >
                                  <Typography
                                    dir="ltr"
                                    sx={{
                                      minWidth: 20,
                                      textAlign: "center",
                                      fontWeight: 600,
                                      color: "text.primary",
                                    }}
                                  >
                                    {Math.max(
                                      1,
                                      Math.min(100, Number(item.quantity || 1)),
                                    )}
                                  </Typography>
                                  <Stack
                                    spacing={0}
                                    sx={{
                                      height: "100%",
                                      justifyContent: "space-between",
                                    }}
                                  >
                                    <IconButton
                                      size="small"
                                      onClick={() =>
                                        incrementEditItemQuantity(index)
                                      }
                                      aria-label="Increase quantity"
                                      tabIndex={-1}
                                      sx={{
                                        minWidth: 0,
                                        width: 16,
                                        height: 12,
                                        p: 0,
                                        borderRadius: 0.5,
                                      }}
                                    >
                                      <KeyboardArrowUpIcon
                                        sx={{ fontSize: 14 }}
                                      />
                                    </IconButton>
                                    <IconButton
                                      size="small"
                                      onClick={() =>
                                        decrementEditItemQuantity(index)
                                      }
                                      aria-label="Decrease quantity"
                                      tabIndex={-1}
                                      sx={{
                                        minWidth: 0,
                                        width: 16,
                                        height: 12,
                                        p: 0,
                                        borderRadius: 0.5,
                                      }}
                                    >
                                      <KeyboardArrowDownIcon
                                        sx={{ fontSize: 14 }}
                                      />
                                    </IconButton>
                                  </Stack>
                                </Box>
                              ) : (
                                <AppTextField
                                  type="number"
                                  dir="ltr"
                                  value={item.quantity}
                                  onChange={(e) =>
                                    onEditItemQuantityChange(
                                      index,
                                      e.target.value,
                                    )
                                  }
                                  label={t("itemQuantity")}
                                  inputHeight={compactInputHeight}
                                  InputLabelProps={{ shrink: true }}
                                  inputProps={{
                                    min: 1,
                                    max: 100,
                                    inputMode: "numeric",
                                  }}
                                  sx={{ width: 100 }}
                                />
                              )}
                              <IconButton
                                aria-label="Delete item"
                                color="error"
                                onClick={() => removeEditItemRow(index)}
                                disabled={isSavingEdit}
                                sx={{ alignSelf: "center" }}
                              >
                                <DeleteOutlineIcon fontSize="small" />
                              </IconButton>
                            </Stack>
                          );
                        })}
                      </Stack>
                    </Stack>
                  </Box>
                ) : null
              }
              onDelete={() => openDeleteConfirmation(list)}
              onToggleItem={toggleItem}
              expandedNoteEditorKey={expandedNoteEditorKey}
              onToggleNoteEditor={(listId, itemId, close) => {
                const key = getItemNoteEditorKey(listId, itemId);
                setExpandedNoteEditorKey((prev) =>
                  close || prev === key ? "" : key,
                );
              }}
              getItemNoteEditorKey={getItemNoteEditorKey}
              getDraftNoteValue={getDraftNoteValue}
              onNoteDraftChange={onNoteDraftChange}
              onSaveNote={saveItemNote}
              isSavingNote={isSavingNote}
              compactInputHeight={compactInputHeight}
              isRtl={isRtl}
              direction={direction}
              t={t}
            />
          ))}

      <LiquidGlassContainer
        cardSx={{
          position: "fixed",
          right: 16,
          bottom: 16,
          zIndex: (muiTheme) => muiTheme.zIndex.fab || 1200,
          borderRadius: 999,
          overflow: "hidden",
        }}
      >
        <Button
          variant="text"
          onClick={openCreateModal}
          startIcon={<AddIcon />}
          sx={{
            borderRadius: 999,
            px: 2.5,
            minWidth: 0,
            whiteSpace: "nowrap",
            color: "text.primary",
            fontWeight: 600,
          }}
        >
          {t("newListButton")}
        </Button>
      </LiquidGlassContainer>

      <GenericModal
        open={isCreateModalOpen}
        onClose={closeCreateModal}
        headerText={t("createShoppingList")}
        topHalf
      >
        <Box component="form" onSubmit={createList}>
          <Stack spacing={1.5}>
            <Stack
              direction="row"
              useFlexGap
              spacing={1}
              sx={{
                gap: 1,
                pb: 1,
              }}
            >
              <Button
                type="button"
                variant="outlined"
                onClick={closeCreateModal}
                startIcon={<CloseIcon />}
                fullWidth
              >
                {t("cancel")}
              </Button>
              <Button
                type="submit"
                variant="contained"
                startIcon={<AddIcon />}
                fullWidth
              >
                {t("create")}
              </Button>
            </Stack>
            <Box sx={{ display: "flex", justifyContent: "center", mt: 1 }}>
              <Button
                type="button"
                onClick={addItemRow}
                startIcon={<AddIcon />}
              >
                {t("newItemButton")}
              </Button>
            </Box>
            <AppTextField
              value={newListTitle}
              onChange={(e) => setNewListTitle(e.target.value)}
              label={t("title")}
              inputHeight={compactInputHeight}
              fullWidth
            />
            <Stack useFlexGap sx={{ rowGap: 2 }}>
              {newListItems.map((itemValue, index) => {
                return (
                  <Stack
                    key={`new-item-${itemValue.rowKey || "initial"}`}
                    direction="row"
                    useFlexGap
                    sx={{
                      gap: 2,
                      mt: 0.5,
                      borderRadius: 1,
                      ...(itemValue.isNew && {
                        "& .MuiOutlinedInput-root, & .new-item-quantity": {
                          animation: `${newItemGlow} 2.5s ease-out`,
                          "@media (prefers-reduced-motion: reduce)": {
                            animation: "none",
                          },
                        },
                      }),
                    }}
                  >
                    <AppTextField
                      value={itemValue.description}
                      onChange={(e) => onItemChange(index, e.target.value)}
                      label={t("itemName")}
                      inputHeight={compactInputHeight}
                      InputLabelProps={{ shrink: true }}
                      placeholder={t("sampleMilk")}
                      fullWidth
                    />
                    {isMobile ? (
                      <Box
                        className="new-item-quantity"
                        sx={{
                          width: 124,
                          height: compactInputHeight,
                          minHeight: compactInputHeight,
                          boxSizing: "border-box",
                          bgcolor: "background.default",
                          border: "1px solid",
                          borderColor: "primary.light",
                          borderRadius: (muiTheme) =>
                            `${muiTheme.shape.borderRadius}px`,
                          display: "flex",
                          flexDirection: "row-reverse",
                          alignItems: "center",
                          justifyContent: "space-between",
                          px: 1,
                        }}
                      >
                        <Typography
                          dir="ltr"
                          sx={{
                            minWidth: 20,
                            textAlign: "center",
                            fontWeight: 600,
                            color: "text.primary",
                          }}
                        >
                          {Math.max(
                            1,
                            Math.min(100, Number(itemValue.quantity || 1)),
                          )}
                        </Typography>
                        <Stack
                          spacing={0}
                          sx={{
                            height: "100%",
                            justifyContent: "space-between",
                          }}
                        >
                          <IconButton
                            size="small"
                            onClick={() => incrementItemQuantity(index)}
                            aria-label="Increase quantity"
                            tabIndex={-1}
                            sx={{
                              minWidth: 0,
                              width: 16,
                              height: 12,
                              p: 0,
                              borderRadius: 0.5,
                            }}
                          >
                            <KeyboardArrowUpIcon sx={{ fontSize: 14 }} />
                          </IconButton>
                          <IconButton
                            size="small"
                            onClick={() => decrementItemQuantity(index)}
                            aria-label="Decrease quantity"
                            tabIndex={-1}
                            sx={{
                              minWidth: 0,
                              width: 16,
                              height: 12,
                              p: 0,
                              borderRadius: 0.5,
                            }}
                          >
                            <KeyboardArrowDownIcon sx={{ fontSize: 14 }} />
                          </IconButton>
                        </Stack>
                      </Box>
                    ) : (
                      <AppTextField
                        type="number"
                        dir="ltr"
                        value={itemValue.quantity}
                        onChange={(e) =>
                          onItemQuantityChange(index, e.target.value)
                        }
                        label={t("itemQuantity")}
                        inputHeight={compactInputHeight}
                        InputLabelProps={{ shrink: true }}
                        inputProps={{
                          min: 1,
                          max: 100,
                          inputMode: "numeric",
                        }}
                        sx={{ width: 100 }}
                      />
                    )}
                    <IconButton
                      aria-label="Delete item"
                      color="error"
                      onClick={() => removeItemRow(index)}
                      sx={{ alignSelf: "center" }}
                    >
                      <DeleteOutlineIcon fontSize="small" />
                    </IconButton>
                  </Stack>
                );
              })}
            </Stack>
          </Stack>
        </Box>
      </GenericModal>

      <AppSnackbar
        open={Boolean(errorMessage)}
        message={errorMessage}
        severity="error"
        onClose={() => setErrorMessage("")}
      />

      <Dialog
        open={Boolean(pendingDeleteList)}
        onClose={closeDeleteConfirmation}
      >
        <DialogTitle>{t("logoutConfirmMessage")}</DialogTitle>
        <DialogContent>
          <Typography color="text.primary">
            {t("deleteListConfirmMessage").replace(
              "{listName}",
              pendingDeleteList?.title || "",
            )}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button
            onClick={closeDeleteConfirmation}
            disabled={isDeletingList}
            startIcon={<CloseIcon />}
          >
            {t("cancel")}
          </Button>
          <Button
            color="error"
            variant="contained"
            onClick={confirmDeleteList}
            startIcon={<DeleteOutlineIcon />}
            disabled={isDeletingList}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
