// Almindelige fødevarer med cirka-værdier pr. 100 g (væsker pr. 100 ml).
// Bruges til at regne kalorier og makroer i kostplanen. Træneren kan altid rette tallene.
export interface Food {
  name: string
  kcal: number
  protein: number
  carbs: number
  fat: number
  /** Gram for 1 stk., hvis det giver mening */
  piece?: number
}

export const FOODS: Food[] = [
  // Morgenmad og mejeri
  { name: 'Havregryn', kcal: 370, protein: 13, carbs: 59, fat: 7 },
  { name: 'Mysli', kcal: 370, protein: 10, carbs: 62, fat: 7 },
  { name: 'Granola', kcal: 450, protein: 10, carbs: 60, fat: 18 },
  { name: 'Letmælk', kcal: 46, protein: 3.5, carbs: 4.8, fat: 1.5 },
  { name: 'Skummetmælk', kcal: 35, protein: 3.5, carbs: 4.8, fat: 0.1 },
  { name: 'Sødmælk', kcal: 64, protein: 3.4, carbs: 4.7, fat: 3.5 },
  { name: 'Skyr naturel', kcal: 63, protein: 11, carbs: 4, fat: 0.2 },
  { name: 'Græsk yoghurt 2 %', kcal: 75, protein: 9, carbs: 4, fat: 2 },
  { name: 'Yoghurt naturel 1,5 %', kcal: 50, protein: 4.5, carbs: 5, fat: 1.5 },
  { name: 'Kvark 0,3 %', kcal: 61, protein: 11, carbs: 4, fat: 0.3 },
  { name: 'Hytteost 4,5 %', kcal: 92, protein: 12.5, carbs: 2, fat: 4 },
  { name: 'Ost 30+', kcal: 265, protein: 30, carbs: 0, fat: 16 },
  { name: 'Ost 45+', kcal: 350, protein: 26, carbs: 0, fat: 27 },
  { name: 'Æg', kcal: 140, protein: 12.5, carbs: 0.5, fat: 10, piece: 60 },
  { name: 'Proteinpulver (valle)', kcal: 380, protein: 78, carbs: 7, fat: 5 },
  { name: 'Proteinbar', kcal: 360, protein: 33, carbs: 30, fat: 12, piece: 55 },

  // Brød og korn
  { name: 'Rugbrød', kcal: 215, protein: 6, carbs: 39, fat: 3, piece: 50 },
  { name: 'Fuldkornsbrød', kcal: 250, protein: 9, carbs: 44, fat: 3.5, piece: 40 },
  { name: 'Knækbrød', kcal: 340, protein: 10, carbs: 65, fat: 2, piece: 12 },
  { name: 'Tortilla wrap', kcal: 300, protein: 8, carbs: 50, fat: 7, piece: 60 },
  { name: 'Ris (rå)', kcal: 355, protein: 7, carbs: 78, fat: 0.7 },
  { name: 'Ris (kogt)', kcal: 130, protein: 2.7, carbs: 28, fat: 0.3 },
  { name: 'Pasta (rå)', kcal: 360, protein: 12.5, carbs: 72, fat: 1.5 },
  { name: 'Pasta (kogt)', kcal: 150, protein: 5.5, carbs: 30, fat: 0.9 },
  { name: 'Bulgur (kogt)', kcal: 83, protein: 3, carbs: 19, fat: 0.2 },
  { name: 'Quinoa (kogt)', kcal: 120, protein: 4.4, carbs: 21, fat: 1.9 },
  { name: 'Kartofler (kogte)', kcal: 75, protein: 1.8, carbs: 16, fat: 0.1 },
  { name: 'Søde kartofler', kcal: 86, protein: 1.6, carbs: 20, fat: 0.1 },

  // Kød, fisk og protein
  { name: 'Kyllingebryst (rå)', kcal: 106, protein: 23, carbs: 0, fat: 1.5 },
  { name: 'Kyllingebryst (stegt)', kcal: 160, protein: 31, carbs: 0, fat: 3.6 },
  { name: 'Hakket oksekød 8–12 %', kcal: 170, protein: 20, carbs: 0, fat: 10 },
  { name: 'Hakket kylling', kcal: 120, protein: 20, carbs: 0, fat: 4 },
  { name: 'Oksefilet', kcal: 130, protein: 22, carbs: 0, fat: 4.5 },
  { name: 'Svinemørbrad', kcal: 110, protein: 22, carbs: 0, fat: 2 },
  { name: 'Kalkunpålæg', kcal: 100, protein: 20, carbs: 2, fat: 1.5 },
  { name: 'Skinkepålæg', kcal: 110, protein: 20, carbs: 1, fat: 3 },
  { name: 'Laks', kcal: 200, protein: 20, carbs: 0, fat: 13 },
  { name: 'Røget laks', kcal: 180, protein: 22, carbs: 0, fat: 10 },
  { name: 'Torsk', kcal: 80, protein: 18, carbs: 0, fat: 0.7 },
  { name: 'Tun i vand', kcal: 110, protein: 25, carbs: 0, fat: 1 },
  { name: 'Rejer', kcal: 85, protein: 18, carbs: 0, fat: 1 },
  { name: 'Tofu', kcal: 145, protein: 15, carbs: 2, fat: 9 },
  { name: 'Kidneybønner (kogte)', kcal: 115, protein: 8, carbs: 16, fat: 0.5 },
  { name: 'Linser (kogte)', kcal: 116, protein: 9, carbs: 20, fat: 0.4 },
  { name: 'Hummus', kcal: 250, protein: 7, carbs: 14, fat: 18 },

  // Frugt og grønt
  { name: 'Banan', kcal: 95, protein: 1.1, carbs: 21, fat: 0.3, piece: 120 },
  { name: 'Æble', kcal: 52, protein: 0.3, carbs: 12, fat: 0.2, piece: 150 },
  { name: 'Appelsin', kcal: 47, protein: 0.9, carbs: 12, fat: 0.1, piece: 150 },
  { name: 'Bær (frosne)', kcal: 45, protein: 0.8, carbs: 9, fat: 0.4 },
  { name: 'Rosiner', kcal: 300, protein: 3, carbs: 79, fat: 0.5 },
  { name: 'Avocado', kcal: 160, protein: 2, carbs: 9, fat: 15, piece: 140 },
  { name: 'Broccoli', kcal: 34, protein: 2.8, carbs: 4, fat: 0.4 },
  { name: 'Gulerod', kcal: 37, protein: 0.9, carbs: 7, fat: 0.2, piece: 80 },
  { name: 'Spinat', kcal: 23, protein: 2.9, carbs: 3.6, fat: 0.4 },
  { name: 'Tomat', kcal: 18, protein: 0.9, carbs: 3.9, fat: 0.2, piece: 100 },
  { name: 'Agurk', kcal: 12, protein: 0.6, carbs: 2, fat: 0.1 },
  { name: 'Salat', kcal: 15, protein: 1.2, carbs: 2, fat: 0.2 },
  { name: 'Majs (dåse)', kcal: 81, protein: 2.5, carbs: 15, fat: 1.2 },
  { name: 'Frosne grøntsager', kcal: 50, protein: 2.5, carbs: 7, fat: 0.5 },

  // Fedt, nødder og andet
  { name: 'Olivenolie', kcal: 900, protein: 0, carbs: 0, fat: 100 },
  { name: 'Smør', kcal: 740, protein: 0.6, carbs: 0.6, fat: 82 },
  { name: 'Peanutbutter', kcal: 600, protein: 25, carbs: 15, fat: 50 },
  { name: 'Mandler', kcal: 580, protein: 21, carbs: 9, fat: 50 },
  { name: 'Valnødder', kcal: 650, protein: 15, carbs: 7, fat: 65 },
  { name: 'Mørk chokolade 70 %', kcal: 600, protein: 8, carbs: 46, fat: 43 },
  { name: 'Honning', kcal: 300, protein: 0.3, carbs: 82, fat: 0 },
  { name: 'Appelsinjuice', kcal: 45, protein: 0.7, carbs: 10, fat: 0.2 },
  { name: 'Sodavand', kcal: 42, protein: 0, carbs: 10.6, fat: 0 },
]

export const findFood = (name: string) => FOODS.find((f) => f.name.toLowerCase() === name.trim().toLowerCase())
