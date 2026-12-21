const recipes=[
['Lemony White Beans with Crispy Rosemary Breadcrumbs',35,'Weeknight',4,
'Beans|2 tbsp olive oil|1 shallot, diced|3 garlic cloves, sliced|2 cans cannellini beans|1 cup vegetable stock|2 handfuls baby spinach|1 lemon, zested and juiced|Salt to taste|Topping|1 tbsp butter|½ cup panko|1 tsp chopped rosemary|¼ cup grated Parmesan',
'Melt the butter in a skillet. Stir in the panko and rosemary until golden, about 3 minutes. Transfer to a bowl.|Warm the oil in the same skillet. Soften the shallot for 5 minutes, then stir in the garlic.|Add the drained beans and stock. Simmer for 15 minutes, crushing a few beans to thicken the broth.|Fold in spinach, lemon juice and zest. Season to taste.|Mix Parmesan into the crumbs and scatter over the beans just before serving.',
'Double the crumbs for tomorrow’s soup.'],
['Jammy Apricot & Almond Cake',65,'Summer',8,'1 cup almond flour|½ cup sugar|3 eggs|¼ cup melted butter|5 apricots, halved','Heat oven to 350°F. Line an 8-inch cake pan.|Whisk eggs and sugar until thick. Fold in flour and butter.|Top with apricots and bake until set, about 45 minutes.','Try plums in September.'],
['Ginger Scallion Noodles',15,'Weeknight',2,'6 oz noodles|3 scallions|1 tbsp grated ginger|2 tbsp soy sauce|1 tbsp sesame oil','Boil noodles according to the packet.|Slice scallions and mix with ginger, soy and oil.|Drain noodles and toss with dressing.','Good cold, too.'],
['Brown Butter Pear Oats',20,'Favorites',2,'1 tbsp butter|1 pear, diced|1 cup rolled oats|2 cups milk','Brown the butter in a saucepan.|Add pear and soften for 4 minutes.|Stir in oats and milk. Simmer until creamy.','Finish with cinnamon.'],
['Charred Corn & Lime Tacos',25,'Summer',2,'2 cups corn|4 tortillas|1 lime|½ cup crumbled feta','Char the corn in a hot skillet.|Warm tortillas and fill with corn.|Add feta and lime juice.','Serve with pickled onions.'],
['Tomato Toast with Basil Ricotta',10,'Summer',2,'2 slices sourdough|½ cup ricotta|4 basil leaves|1 tomato|Salt to taste','Toast the bread until crisp.|Chop basil and fold into ricotta.|Spread on toast, layer with sliced tomato and season.','Salt the tomato first.']
]

export const samples = recipes.map(([title,minutes,group,yieldCount,items,steps,note],i) => ({
  id:'sample-'+i,title,minutes,cooking_time:minutes+' min',original_yield:'Serves '+yieldCount,
  groups:[group],created_at:String(i),notes:[note],search:(title+' '+items).toLowerCase(),
  ingredients:items.split('|').filter(line=>!['Beans','Topping'].includes(line)).map((original_line,position)=>({
    original_line,position,section_position:i===0 && position>=8 ? 1 : 0,
    section:i===0 ? (position>=8?'Topping':'Beans') : null
  })),
  instructions:steps.split('|').map((step_text,position)=>({step_text,position,section_position:0}))
}))
