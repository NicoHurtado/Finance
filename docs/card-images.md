# Imágenes de tarjetas

Las carátulas que usa la app están en `public/cards/app/` (WebP optimizados,
hasta 960 px de ancho) y las elige `lib/finance/card-presets.ts`. Los diseños
y marcas pertenecen a sus emisores; se tomaron de sus fuentes oficiales, no son
ilustraciones generadas.

| Archivo | Fuente oficial |
| --- | --- |
| `bancolombia-visa-platinum.webp` | [Bancolombia: Visa](https://www.bancolombia.com/personas/productos/tarjetas-credito/visa) |
| `bancolombia-visa-lifemiles.webp` | [Bancolombia: Visa](https://www.bancolombia.com/personas/productos/tarjetas-credito/visa) (Visa Avianca Lifemiles) |
| `bancolombia-visa-infinite.webp` | [Bancolombia: Visa](https://www.bancolombia.com/personas/productos/tarjetas-credito/visa) (Visa Infinite, la «Black») |
| `bancolombia-mastercard-platinum.webp` | [Bancolombia: Mastercard](https://www.bancolombia.com/personas/productos/tarjetas-credito/mastercard) |
| `bancolombia-amex-gold.webp` | [Bancolombia: American Express Gold](https://www.bancolombia.com/personas/productos/tarjetas-credito/american-express/gold) |
| `bancolombia-debito.webp` | [Bancolombia: débito](https://www.bancolombia.com/personas/tarjetas-debito) |
| `nu-credit.webp` | [Nu Colombia](https://nu.com.co/credito/) (versión Apple Wallet, sin chip) |
| `rappicard.webp` | [RappiCard Colombia](https://www.rappicard.co/) (frente aislado y girado a horizontal) |
| `arq-green.webp` | ARQ Global verde, imagen aportada por el usuario (conversión sin pérdida) |

Las imágenes a resolución completa, los originales sin recortar y la variante
metálica de ARQ ya no se publican con la app; siguen en el historial de git:

```bash
git show 4571a54:public/cards/arq-green.png > arq-green.png
```

(los demás, con `git ls-tree -r 4571a54 public/cards`).

La foto va sola: el nombre, los últimos dígitos y el saldo son HTML encima de
ella. Las miniaturas usan `object-contain` y conservan la proporción natural.
