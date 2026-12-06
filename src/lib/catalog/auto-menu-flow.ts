import type { CatalogItem } from '@/types';
import { formatCatalogPrice } from './catalog';
import type {
  CollectInputNodeConfig,
  HandoffNodeConfig,
  SendListNodeConfig,
  StartNodeConfig,
} from '@/lib/flows/types';
import { validateFlowForActivation } from '@/lib/flows/validate';

export const AUTO_MENU_FLOW_NAME = 'Auto Catalog Menu';
export const AUTO_MENU_DEFAULT_KEYWORDS = [
  'menu',
  'catalog',
  'book',
  'price',
  'hi',
];

const MAX_LIST_ROWS = 10;
const MAX_SECTION_TITLE = 24;
const MAX_ROW_TITLE = 24;
const MAX_ROW_DESC = 72;

function truncate(text: string, max: number): string {
  const clean = text.trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1)}…`;
}

export interface AutoMenuFlowSpec {
  name: string;
  trigger_type: 'keyword';
  trigger_config: {
    keywords: string[];
    match_type: 'contains';
  };
  entry_node_id: 'start';
  nodes: Array<{
    node_key: string;
    node_type: 'start' | 'send_list' | 'collect_input' | 'handoff';
    config:
      | StartNodeConfig
      | SendListNodeConfig
      | CollectInputNodeConfig
      | HandoffNodeConfig;
    position_x: number;
    position_y: number;
  }>;
}

/**
 * Builds a validated interactive WhatsApp List Flow from the account's
 * live in-stock `catalog_items` (up to Meta's 10-row limit).
 */
export function buildAutoMenuFlowSpec(
  items: readonly CatalogItem[],
  options?: { keywords?: string[] },
): AutoMenuFlowSpec {
  const inStock = items.filter((i) => i.in_stock).slice(0, MAX_LIST_ROWS);
  if (inStock.length === 0) {
    throw new Error(
      'Add at least one in-stock catalog item before publishing the Auto-Menu Flow.',
    );
  }

  const byCategory = new Map<string, CatalogItem[]>();
  for (const item of inStock) {
    const cat = item.category?.trim() || 'Menu';
    const list = byCategory.get(cat) ?? [];
    list.push(item);
    byCategory.set(cat, list);
  }

  const sections: SendListNodeConfig['sections'] = [];
  for (const [category, catItems] of byCategory.entries()) {
    sections.push({
      title: truncate(category, MAX_SECTION_TITLE),
      rows: catItems.map((item, idx) => {
        const priceStr = formatCatalogPrice(
          Number(item.price),
          item.currency || 'INR',
        );
        const rawDesc = item.description
          ? `${priceStr} · ${item.description}`
          : priceStr;

        return {
          reply_id: `item_${item.id.slice(0, 12)}_${idx}`,
          title: truncate(item.name, MAX_ROW_TITLE),
          description: truncate(rawDesc, MAX_ROW_DESC),
          next_node_key: 'ask_order',
        };
      }),
    });
  }

  const keywords =
    options?.keywords && options.keywords.length > 0
      ? options.keywords.map((k) => k.trim()).filter(Boolean)
      : AUTO_MENU_DEFAULT_KEYWORDS;

  const spec: AutoMenuFlowSpec = {
    name: AUTO_MENU_FLOW_NAME,
    trigger_type: 'keyword',
    trigger_config: {
      keywords,
      match_type: 'contains',
    },
    entry_node_id: 'start',
    nodes: [
      {
        node_key: 'start',
        node_type: 'start',
        config: { next_node_key: 'catalog_menu' },
        position_x: 100,
        position_y: 120,
      },
      {
        node_key: 'catalog_menu',
        node_type: 'send_list',
        config: {
          header_text: 'Our Menu & Catalog',
          text: 'Welcome! Tap "View Menu" below to browse our available items and prices.',
          footer_text: 'Tap an item to place an order',
          button_label: 'View Menu',
          sections,
        },
        position_x: 380,
        position_y: 120,
      },
      {
        node_key: 'ask_order',
        node_type: 'collect_input',
        config: {
          prompt_text:
            'Great choice! Please reply with your quantity and delivery address (or any question) so our team can confirm your order.',
          var_key: 'order_details',
          next_node_key: 'handoff_agent',
        },
        position_x: 680,
        position_y: 120,
      },
      {
        node_key: 'handoff_agent',
        node_type: 'handoff',
        config: {
          note: 'Auto-Menu order inquiry: {{vars.order_details}}',
        },
        position_x: 980,
        position_y: 120,
      },
    ],
  };

  const validation = validateFlowForActivation(
    {
      name: spec.name,
      trigger_type: spec.trigger_type,
      trigger_config: spec.trigger_config,
      entry_node_id: spec.entry_node_id,
    },
    spec.nodes.map((n) => ({
      node_key: n.node_key,
      node_type: n.node_type,
      config: n.config as unknown as Record<string, unknown>,
    })),
  );

  const errors = validation.filter((i) => i.severity === 'error');
  if (errors.length > 0) {
    throw new Error(`Generated flow failed validation: ${errors[0].message}`);
  }

  return spec;
}
