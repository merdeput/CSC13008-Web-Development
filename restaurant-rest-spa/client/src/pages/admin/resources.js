export const RESOURCES = {
  dishes: { label: 'Món ăn', endpoint: 'dishes', fields: ['name', 'description', 'price', 'categoryId', 'chefId', 'imageUrl', 'ingredientIds', 'isPublished', 'isAvailable', 'isFeatured'], create: { name: '', description: '', price: '', categoryId: '', chefId: '', imageUrl: '', ingredientIds: [], isPublished: false, isAvailable: true, isFeatured: false } },
  chefs: { label: 'Đầu bếp', endpoint: 'chefs', fields: ['name', 'title', 'bio', 'specialty', 'imageUrl', 'sortOrder', 'dishIds', 'isPublished'], create: { name: '', title: '', bio: '', specialty: '', imageUrl: '', sortOrder: '0', dishIds: [], isPublished: false } },
  ingredients: { label: 'Nguyên liệu', endpoint: 'ingredients', fields: ['name'], create: { name: '' } },
  reservations: { label: 'Đặt bàn', endpoint: 'reservations', fields: ['customerName', 'phone', 'email', 'guestCount', 'date', 'time', 'status', 'customerNote', 'adminNote'], create: {} }
};

export function pathFor(resource) {
  return `/api/admin/${RESOURCES[resource].endpoint}`;
}
