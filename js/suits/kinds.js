// The kinds of area a street can run through. js/area.js works out which one a place is; labels in this folder name them as @suburb.
// like: the kind to borrow from where nothing is made for this one.
export const KINDS = {
  suburb: { name: 'houses and flats' },
  shops: { name: 'a local or older row of shops' },
  centre: { name: 'the city centre, or anywhere built as tall' },
  offices: { name: 'offices and business parks', like: 'centre' },
  mall: { name: 'malls, big shops and their car parks', like: 'shops' },
  industrial: { name: 'factories, warehouses and yards' },
};
