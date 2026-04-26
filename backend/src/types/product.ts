export interface Product {
  id: number;
  categoria: string;
  nombre: string;
  marca?: string;
  descripcion: string;
  precio: number;
  stock: number;
  image: string;
  specs?: string[];
  recommendationNote?: string;
  rankLabel?: string;
}
