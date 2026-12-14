export type ItemGrade = 'NORMAL' | 'UNIQUE';

export interface InventoryItem {
  inventoryId: number;
  itemId: number;
  itemCode: string;
  name: string;
  imageUrl: string | null;
  grade: ItemGrade;
  isEquipped: boolean;
}

export interface InventoryResponse {
  inventoryList: InventoryItem[];
  totalCount: number;
}
