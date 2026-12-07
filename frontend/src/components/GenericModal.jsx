import CloseIcon from "@mui/icons-material/Close";
import {
  Box,
  Fade,
  IconButton,
  Modal,
  Stack,
  Typography,
} from "@mui/material";

export default function GenericModal({
  open,
  onClose,
  headerText = "",
  headerContent = null,
  headerIcon = null,
  children,
  width = 560,
  showCloseButton = true,
  topHalf = false,
  equalEdgeSpacing = false,
}) {
  return (
    <Modal
      open={Boolean(open)}
      onClose={onClose}
      closeAfterTransition
      slotProps={{
        backdrop: {
          sx: {
            // backdropFilter: "blur(8px)",
            backgroundColor: "rgba(0, 0, 0, 0.45)",
          },
        },
      }}
    >
      <Fade in={Boolean(open)}>
        <Box
          sx={{
            position: "absolute",
            top: equalEdgeSpacing ? 16 : topHalf ? "25%" : "50%",
            left: "50%",
            transform: equalEdgeSpacing ? "translateX(-50%)" : "translate(-50%, -50%)",
            width: equalEdgeSpacing ? "calc(100% - 32px)" : { xs: "92vw", sm: width },
            maxHeight: equalEdgeSpacing ? "calc(50vh - 16px)" : topHalf ? "50vh" : "85vh",
            boxSizing: "border-box",
            overflow: "hidden",
            bgcolor: "background.paper",
            border: "1px solid",
            borderColor: "divider",
            borderRadius: 1,
            boxShadow: 24,
          }}
        >
          <Box
            sx={{
            maxHeight: equalEdgeSpacing ? "calc(50vh - 18px)" : topHalf ? "calc(50vh - 2px)" : "calc(85vh - 2px)",
            boxSizing: "border-box",
            overflowY: "auto",
            scrollbarWidth: "thin",
            scrollbarColor: (muiTheme) =>
              `${muiTheme.palette.primary.main} ${muiTheme.palette.background.paper}`,
            "&::-webkit-scrollbar": {
              width: 8,
            },
            "&::-webkit-scrollbar-track": {
              backgroundColor: "background.paper",
              borderRadius: 999,
            },
            "&::-webkit-scrollbar-thumb": {
              backgroundColor: "primary.main",
              border: "2px solid",
              borderColor: "background.paper",
              borderRadius: 999,
            },
            "&::-webkit-scrollbar-thumb:hover": {
              backgroundColor: "primary.dark",
            },
            pt: 1,
            pb: 2,
            px: 2,
          }}
        >
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
            sx={{ mb: 1.5 }}
          >
            <Stack direction="row" alignItems="center" spacing={1} sx={{ flex: 1, minWidth: 0 }}>
              {headerIcon}
              {headerContent || <Typography variant="subtitle1">{headerText}</Typography>}
            </Stack>
            {showCloseButton && (
              <IconButton aria-label="Close modal" onClick={onClose} size="small">
                <CloseIcon />
              </IconButton>
            )}
          </Stack>
          <Box>{children}</Box>
          </Box>
        </Box>
      </Fade>
    </Modal>
  );
}
