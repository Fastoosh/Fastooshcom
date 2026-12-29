-- Goes back to the text from before use_case_colors_261.sql.

DO $$
BEGIN
  UPDATE site_settings SET value = (
    SELECT jsonb_agg(CASE WHEN x ->> 'slug' = 'social-media-ad-variants-from-spreadsheet'
      THEN x || jsonb_build_object('body', replace(x ->> 'body', $uc$## Change colors from the table

Text and pictures cover most tests. For a background color, add the effect **Expression Controls > Color Control** to a layer of your template, name it `#Background`, and link the color to it with the pick whip. Then add a column called `#Background` to the table, with values such as `#FF6B35`. This works in the free version.

With Pro, you don’t link anything by hand: select a property in the timeline, open **Tools > Drive a property**, type a name and click **Drive**. It also works for numbers, such as the length of a bar, and for showing or hiding a “New” badge with yes or no.$uc$, $uc$## Change colors from the table (Pro)

Text and pictures cover most tests. To change a background color, select the color property in the timeline, open **Tools > Drive a property**, type `Background` and click **Drive**. Then add a column called `#Background` to the table, with values such as `#FF6B35`.

The same works for numbers, such as the length of a bar, and for showing or hiding a “New” badge with yes or no.$uc$)) ELSE x END ORDER BY i)
    FROM jsonb_array_elements(value::jsonb) WITH ORDINALITY AS t(x, i))
  WHERE key = 'useCases' AND EXISTS (SELECT 1 FROM jsonb_array_elements(value::jsonb) y
    WHERE y ->> 'slug' = 'social-media-ad-variants-from-spreadsheet' AND position($uc$## Change colors from the table

Text and pictures cover most tests. For a background color, add the effect **Expression Controls > Color Control** to a layer of your template, name it `#Background`, and link the color to it with the pick whip. Then add a column called `#Background` to the table, with values such as `#FF6B35`. This works in the free version.

With Pro, you don’t link anything by hand: select a property in the timeline, open **Tools > Drive a property**, type a name and click **Drive**. It also works for numbers, such as the length of a bar, and for showing or hiding a “New” badge with yes or no.$uc$ IN y ->> 'body') > 0);
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The article is not as expected. Nothing was updated.';
  END IF;
END $$;
