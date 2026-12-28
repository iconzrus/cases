/* Демо-данные «Виза»: студия и счета вымышлены. Состояние живёт только в памяти страницы. */
window.FlowData = {
  limit: 100000,
  studio: 'Студия «Полдень»',
  roles: {
    dept: { id: 'dept', title: 'Руководитель отдела', person: 'Ирина Соколова' },
    dir: { id: 'dir', title: 'Директор', person: 'Павел Ершов' }
  },
  stages: [
    { id: 'dept', title: 'Руководитель отдела' },
    { id: 'dir', title: 'Директор' }
  ],
  statuses: {
    dept: { label: 'У руководителя отдела', short: 'У отдела' },
    dir: { label: 'У директора', short: 'У директора' },
    approved: { label: 'Согласован', short: 'Согласован' },
    rejected: { label: 'Отклонён', short: 'Отклонён' }
  },
  initialInvoices: [
    {
      id: 'inv-148',
      number: '148-А',
      supplier: 'ООО «Северный свет»',
      amount: 148000,
      purpose: 'Монтаж витринного освещения в шоуруме',
      status: 'dept',
      history: [
        { type: 'submitted', stage: null, time: '28.12, 09:40', at: 202612280940, actor: 'Анна Ветрова', roleTitle: 'Менеджер проекта', title: 'Счёт подан на согласование', note: '' }
      ]
    },
    {
      id: 'inv-100',
      number: '100-Б',
      supplier: 'ИП Ковалёва А. С.',
      amount: 100000,
      purpose: 'Ретушь каталога, 120 фотографий',
      status: 'dept',
      history: [
        { type: 'submitted', stage: null, time: '28.12, 10:05', at: 202612281005, actor: 'Анна Ветрова', roleTitle: 'Менеджер проекта', title: 'Счёт подан на согласование', note: '' }
      ]
    },
    {
      id: 'inv-101',
      number: '101-Г',
      supplier: 'ООО «Кадровый полюс»',
      amount: 100001,
      purpose: 'Аренда осветительного оборудования на съёмку',
      status: 'dir',
      history: [
        { type: 'submitted', stage: null, time: '28.12, 09:10', at: 202612280910, actor: 'Анна Ветрова', roleTitle: 'Менеджер проекта', title: 'Счёт подан на согласование', note: '' },
        { type: 'approved', stage: 'dept', time: '28.12, 09:55', at: 202612280955, actor: 'Ирина Соколова', roleTitle: 'Руководитель отдела', title: 'Согласовано руководителем отдела', note: 'Сумма выше 100 000 ₽ — счёт передан директору' }
      ]
    },
    {
      id: 'inv-99',
      number: '99-В',
      supplier: 'Типография «Грань»',
      amount: 99999,
      purpose: 'Печать буклетов, тираж 500 шт.',
      status: 'approved',
      history: [
        { type: 'submitted', stage: null, time: '27.12, 14:20', at: 202612271420, actor: 'Анна Ветрова', roleTitle: 'Менеджер проекта', title: 'Счёт подан на согласование', note: '' },
        { type: 'approved', stage: 'dept', time: '27.12, 15:05', at: 202612271505, actor: 'Ирина Соколова', roleTitle: 'Руководитель отдела', title: 'Согласовано руководителем отдела', note: 'В пределах лимита 100 000 ₽ — директор не требуется' }
      ]
    },
    {
      id: 'inv-87',
      number: '87-Д',
      supplier: 'ООО «Бумага и краска»',
      amount: 24600,
      purpose: 'Расходные материалы для печати',
      status: 'approved',
      history: [
        { type: 'submitted', stage: null, time: '26.12, 11:00', at: 202612261100, actor: 'Анна Ветрова', roleTitle: 'Менеджер проекта', title: 'Счёт подан на согласование', note: '' },
        { type: 'approved', stage: 'dept', time: '26.12, 11:40', at: 202612261140, actor: 'Ирина Соколова', roleTitle: 'Руководитель отдела', title: 'Согласовано руководителем отдела', note: 'В пределах лимита 100 000 ₽ — директор не требуется' }
      ]
    },
    {
      id: 'inv-73',
      number: '73-Ж',
      supplier: 'ООО «Прайм-Логистика»',
      amount: 58900,
      purpose: 'Доставка оборудования на площадку',
      status: 'dept',
      history: [
        { type: 'submitted', stage: null, time: '28.12, 10:20', at: 202612281020, actor: 'Анна Ветрова', roleTitle: 'Менеджер проекта', title: 'Счёт подан на согласование', note: '' }
      ]
    },
    {
      id: 'inv-112',
      number: '112-Е',
      supplier: 'ИП Мельник О. В.',
      amount: 64500,
      purpose: 'Звук для промо-ролика',
      status: 'rejected',
      history: [
        { type: 'submitted', stage: null, time: '27.12, 12:15', at: 202612271215, actor: 'Анна Ветрова', roleTitle: 'Менеджер проекта', title: 'Счёт подан на согласование', note: '' },
        { type: 'rejected', stage: 'dept', time: '27.12, 13:02', at: 202612271302, actor: 'Ирина Соколова', roleTitle: 'Руководитель отдела', title: 'Отклонено руководителем отдела', note: 'Причина: нет сметы и договора с подрядчиком' }
      ]
    },
    {
      id: 'inv-56',
      number: '56-З',
      supplier: 'Фотостудия «Лофт 12»',
      amount: 36000,
      purpose: 'Аренда павильона на две смены',
      status: 'rejected',
      history: [
        { type: 'submitted', stage: null, time: '24.12, 16:10', at: 202612241610, actor: 'Анна Ветрова', roleTitle: 'Менеджер проекта', title: 'Счёт подан на согласование', note: '' },
        { type: 'rejected', stage: 'dept', time: '24.12, 17:00', at: 202612241700, actor: 'Ирина Соколова', roleTitle: 'Руководитель отдела', title: 'Отклонено руководителем отдела', note: 'Причина: дублирует аренду по договору № 41' }
      ]
    }
  ]
};
