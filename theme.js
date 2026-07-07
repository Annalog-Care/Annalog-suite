// Single source of truth for colors, spacing, and type sizes.
// Every screen imports from here so the whole app changes together.
export const colors = {
  primary: '#1D7A8C',      // calm teal-blue — headers, active tab, buttons
  primarySoft: '#E4F1F4',  // pale tint for chips and highlights
  green: '#2E9E6B',        // success / completed / "given"
  greenSoft: '#E3F3EB',
  amber: '#C88A2D',        // pending / warning
  amberSoft: '#F8EEDD',
  danger: '#C0564B',       // allergies, overdue
  dangerSoft: '#F7E7E5',
  bg: '#F4F7F8',           // app background
  card: '#FFFFFF',
  border: '#E2E9EB',
  text: '#15292E',
  textMuted: '#5B7178',
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };

export const type = {
  title: { fontSize: 22, fontWeight: '700', color: colors.text },
  heading: { fontSize: 17, fontWeight: '700', color: colors.text },
  body: { fontSize: 15, color: colors.text },
  caption: { fontSize: 13, color: colors.textMuted },
};

// Shared card look used on every screen.
export const card = {
  backgroundColor: colors.card,
  borderRadius: 14,
  padding: spacing.lg,
  borderWidth: 1,
  borderColor: colors.border,
};
