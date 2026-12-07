export interface Product {
  id: number;
  name: string;
  description: string;
  price: number;
  stockQuantity: number;
  categoryId: number;
  categoryName?: string;
  imageUrl?: string;
}

export interface CreateProduct {
  name: string;
  description: string;
  price: number;
  stockQuantity: number;
  categoryId: number;
  image?: File | null;
}

export interface UpdateProduct {
  name: string;
  description: string;
  price: number;
  stockQuantity: number;
  categoryId: number;
}