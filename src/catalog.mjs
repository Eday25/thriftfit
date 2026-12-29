// Demo thrift catalogue: one-off items, Indonesian UMKM seller framing.
// imagePath = original illustration shipped in public/garments (no copyrighted
// photos). In live mode the server uploads that PNG to Clothsy POST /images
// and passes the returned id as garmentImageId; a seller's own photo uploaded
// in the Seller panel replaces it. imageUrl (public HTTPS JPEG/PNG, no
// redirects) is also honoured if a seller hosts their photo.
// Measurements are flat garment measurements in cm, as thrift sellers list them.
// co2KgSaved is a labelled estimate vs buying an equivalent new garment.
export const CATALOG = [
  { id: "denim-jacket", title: "Cropped denim jacket", size: "M", priceIdr: 145000, condition: "like-new", color: "#3b6ea5", seller: "ThriftKu Bandung", category: "outerwear", occasions: ["casual", "campus"], chestCm: 104, waistCm: 96, lengthCm: 55, co2KgSaved: 8.5, imagePath: "public/garments/denim-jacket.png", imageUrl: null },
  { id: "batik-shirt", title: "Batik mega mendung shirt", size: "L", priceIdr: 98000, condition: "good", color: "#7a4a21", seller: "BatikSecond Solo", category: "shirt", occasions: ["formal", "office", "event"], chestCm: 112, waistCm: 108, lengthCm: 72, co2KgSaved: 5.2, imagePath: "public/garments/batik-shirt.png", imageUrl: null },
  { id: "linen-dress", title: "Linen summer dress", size: "S", priceIdr: 120000, condition: "good", color: "#c96f4a", seller: "ThriftKu Bandung", category: "dress", occasions: ["casual", "event"], chestCm: 88, waistCm: 72, lengthCm: 105, co2KgSaved: 6.8, imagePath: "public/garments/linen-dress.png", imageUrl: null },
  { id: "cargo-pants", title: "Utility cargo pants", size: "M", priceIdr: 110000, condition: "worn", color: "#5b6448", seller: "PrelovedJkt", category: "pants", occasions: ["casual", "campus"], chestCm: null, waistCm: 80, lengthCm: 98, co2KgSaved: 7.1, imagePath: "public/garments/cargo-pants.png", imageUrl: null },
  { id: "knit-sweater", title: "Oversized knit sweater", size: "XL", priceIdr: 135000, condition: "like-new", color: "#8a5a7d", seller: "PrelovedJkt", category: "knit", occasions: ["casual", "office"], chestCm: 124, waistCm: 118, lengthCm: 70, co2KgSaved: 9.4, imagePath: "public/garments/knit-sweater.png", imageUrl: null },
  { id: "kebaya-top", title: "Modern kebaya top", size: "S", priceIdr: 175000, condition: "like-new", color: "#a8324f", seller: "BatikSecond Solo", category: "top", occasions: ["formal", "event"], chestCm: 90, waistCm: 76, lengthCm: 62, co2KgSaved: 4.6, imagePath: "public/garments/kebaya-top.png", imageUrl: null },
];
