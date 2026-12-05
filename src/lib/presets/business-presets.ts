import type { InteractiveMessagePayload } from '@/lib/whatsapp/interactive';

export type BusinessPresetId = 'gas_agency' | 'saree_shop' | 'curry_shop';

export interface PresetStage {
  name: string;
  color: string;
}

export interface PresetCustomField {
  field_name: string;
  field_type: 'text';
}

export interface PresetTag {
  name: string;
  color: string;
}

export interface PresetQuickReply {
  title: string;
  kind: 'text' | 'interactive';
  content_text?: string;
  interactive_payload?: InteractiveMessagePayload;
}

export interface BusinessPreset {
  id: BusinessPresetId;
  name: string;
  tagline: string;
  description: string;
  defaultCurrency: string;
  pipeline: {
    name: string;
    stages: PresetStage[];
  };
  customFields: PresetCustomField[];
  tags: PresetTag[];
  quickReplies: PresetQuickReply[];
}

export const BUSINESS_PRESETS: readonly BusinessPreset[] = [
  {
    id: 'gas_agency',
    name: 'Gas Agency (LPG)',
    tagline: 'Cylinder bookings, delivery tracking & refill reminders',
    description:
      'Configures a Cylinder Bookings pipeline, Consumer ID & Cylinder Type fields, customer tags, and 1-tap WhatsApp booking menus.',
    defaultCurrency: 'INR',
    pipeline: {
      name: 'Cylinder Bookings',
      stages: [
        { name: 'New Booking', color: '#3b82f6' },
        { name: 'Verified Consumer', color: '#8b5cf6' },
        { name: 'Out for Delivery', color: '#f59e0b' },
        { name: 'Delivered', color: '#10b981' },
        { name: 'Issue / Cancelled', color: '#ef4444' },
      ],
    },
    customFields: [
      { field_name: 'Consumer ID', field_type: 'text' },
      { field_name: 'Cylinder Type', field_type: 'text' },
      { field_name: 'Delivery Area', field_type: 'text' },
      { field_name: 'Last Refill Date', field_type: 'text' },
    ],
    tags: [
      { name: 'Domestic', color: '#3b82f6' },
      { name: 'Commercial', color: '#8b5cf6' },
      { name: 'VIP / Priority', color: '#f59e0b' },
      { name: 'Refill Due', color: '#ef4444' },
    ],
    quickReplies: [
      {
        title: 'Book Cylinder Menu',
        kind: 'interactive',
        interactive_payload: {
          kind: 'buttons',
          header: 'LPG Cylinder Booking',
          body: 'Welcome! Tap an option below to book your refill or check delivery status.',
          footer: 'Reply with your Consumer ID if new',
          buttons: [
            { id: 'book_14kg', title: 'Book 14.2kg' },
            { id: 'book_19kg', title: 'Book 19kg' },
            { id: 'check_status', title: 'Check Status' },
          ],
        },
      },
      {
        title: 'Out for Delivery',
        kind: 'text',
        content_text:
          'Your LPG cylinder is out for delivery! Please keep your Consumer ID and UPI/cash payment ready.',
      },
      {
        title: 'Refill Reminder',
        kind: 'text',
        content_text:
          'Hello! It has been ~30 days since your last cylinder delivery. Reply BOOK to schedule your next refill.',
      },
    ],
  },
  {
    id: 'saree_shop',
    name: 'Saree Shop & Boutique',
    tagline: 'Visual inquiries, bridal orders & dispatch updates',
    description:
      'Configures a Saree Orders pipeline, fabric & budget fields, buyer segment tags, and interactive category quick-pickers.',
    defaultCurrency: 'INR',
    pipeline: {
      name: 'Saree Orders',
      stages: [
        { name: 'Inquiry', color: '#3b82f6' },
        { name: 'Shortlisted', color: '#8b5cf6' },
        { name: 'Payment Pending', color: '#f59e0b' },
        { name: 'Dispatched', color: '#06b6d4' },
        { name: 'Delivered', color: '#10b981' },
      ],
    },
    customFields: [
      { field_name: 'Preferred Fabric', field_type: 'text' },
      { field_name: 'Budget Range', field_type: 'text' },
      { field_name: 'Buyer Type', field_type: 'text' },
      { field_name: 'Delivery City', field_type: 'text' },
    ],
    tags: [
      { name: 'Bridal', color: '#ec4899' },
      { name: 'Silk Lover', color: '#8b5cf6' },
      { name: 'Reseller', color: '#3b82f6' },
      { name: 'COD', color: '#f59e0b' },
      { name: 'Repeat Buyer', color: '#10b981' },
    ],
    quickReplies: [
      {
        title: 'Saree Category Picker',
        kind: 'interactive',
        interactive_payload: {
          kind: 'buttons',
          header: 'Latest Saree Collection',
          body: 'Which collection would you like to browse today? Tap below to see photos & prices.',
          footer: 'Worldwide shipping available',
          buttons: [
            { id: 'cat_silk', title: 'Silk Sarees' },
            { id: 'cat_cotton', title: 'Cotton / Daily' },
            { id: 'cat_bridal', title: 'Bridal / Party' },
          ],
        },
      },
      {
        title: 'Payment & Dispatch',
        kind: 'text',
        content_text:
          'Thank you for shortlisting! Please share your delivery address and complete UPI payment to confirm dispatch. We will share your tracking ID right here.',
      },
      {
        title: 'New Arrivals',
        kind: 'text',
        content_text:
          'Fresh saree stock just arrived! Reply with your preferred fabric or budget to see today’s curated pieces.',
      },
    ],
  },
  {
    id: 'curry_shop',
    name: 'Curry Shop & Takeaway',
    tagline: 'Daily menus, kitchen order board & pickup alerts',
    description:
      'Configures a Daily Orders kitchen pipeline, spice & delivery fields, tiffin/regular tags, and interactive menu prompts.',
    defaultCurrency: 'INR',
    pipeline: {
      name: 'Daily Orders',
      stages: [
        { name: 'New Order', color: '#3b82f6' },
        { name: 'Preparing', color: '#f59e0b' },
        { name: 'Ready for Pickup / Delivery', color: '#8b5cf6' },
        { name: 'Completed', color: '#10b981' },
        { name: 'Cancelled', color: '#ef4444' },
      ],
    },
    customFields: [
      { field_name: 'Order Type', field_type: 'text' },
      { field_name: 'Spice Level', field_type: 'text' },
      { field_name: 'Delivery Address', field_type: 'text' },
      { field_name: 'Preferred Slot', field_type: 'text' },
    ],
    tags: [
      { name: 'Regular', color: '#10b981' },
      { name: 'Tiffin Plan', color: '#3b82f6' },
      { name: 'Veg Only', color: '#22c55e' },
      { name: 'Party Order', color: '#f59e0b' },
    ],
    quickReplies: [
      {
        title: 'Today Menu Quick Ask',
        kind: 'interactive',
        interactive_payload: {
          kind: 'buttons',
          header: 'Fresh Home-Style Curries',
          body: 'Hungry? Tap below to view today’s hot curries, tiffin plans, or check your order.',
          footer: 'Freshly prepared daily',
          buttons: [
            { id: 'menu_today', title: 'Today Menu' },
            { id: 'menu_tiffin', title: 'Tiffin Plans' },
            { id: 'order_track', title: 'Track Order' },
          ],
        },
      },
      {
        title: 'Order Confirmed',
        kind: 'text',
        content_text:
          'Order received! Your food is being freshly prepared. We will message you as soon as it is ready.',
      },
      {
        title: 'Order Ready',
        kind: 'text',
        content_text:
          'Your order is hot and ready! You can pick it up at the counter or our delivery partner is on the way.',
      },
    ],
  },
] as const;

export function getBusinessPreset(id: string): BusinessPreset | undefined {
  return BUSINESS_PRESETS.find((preset) => preset.id === id);
}
