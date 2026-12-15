const NP_API_ENDPOINT = 'https://api.novaposhta.ua/v2.0/json/';

async function callNovaPoshta(modelName, calledMethod, methodProperties) {
  const res = await fetch(NP_API_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      apiKey: '',
      modelName,
      calledMethod,
      methodProperties,
    }),
  });
  const json = await res.json();
  if (!json.success) {
    throw new Error('Nova Poshta API error');
  }
  return json.data || [];
}

export async function searchNpSettlements(cityName, limit = '20') {
  const data = await callNovaPoshta('Address', 'searchSettlements', {
    CityName: cityName.trim(),
    Limit: String(limit),
    Page: '1',
  });
  const addresses = (data[0] && data[0].Addresses) || [];
  return addresses.filter(
    (a) => a.DeliveryCity && (a.Warehouses > 0 || a.AddressDeliveryAllowed)
  );
}

export async function fetchCityWarehouses(cityRef, findQuery = '', subtype = 'У відділення') {
  const props = {
    CityRef: cityRef,
    Limit: '500',
    Page: '1',
  };
  if (findQuery.trim()) {
    props.FindByString = findQuery.trim();
  }
  const list = await callNovaPoshta('AddressGeneral', 'getWarehouses', props);
  return list.filter((w) =>
    subtype === 'У поштомат'
      ? w.CategoryOfWarehouse === 'Postomat'
      : w.CategoryOfWarehouse !== 'Postomat'
  );
}
