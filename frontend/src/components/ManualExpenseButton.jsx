import AddIcon from "@mui/icons-material/Add";
import { IconButton } from "@mui/material";
import LiquidGlassContainer from "./LiquidGlassContainer";

export default function ManualExpenseButton({ label, onClick, sx }) {
  return (
    <LiquidGlassContainer
      cardSx={{ display: "inline-block", flexShrink: 0, width: 40, height: 40, borderRadius: "50%", ...sx }}
      contentSx={{ px: { xs: 0, sm: 0 }, width: "100%", height: "100%" }}
    >
      <IconButton aria-label={label} title={label} onClick={onClick} sx={{ color: "primary.main", width: 40, height: 40 }}>
        <AddIcon />
      </IconButton>
    </LiquidGlassContainer>
  );
}
