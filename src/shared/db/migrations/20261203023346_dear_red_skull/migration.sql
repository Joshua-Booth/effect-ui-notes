CREATE TABLE "tag_colors" (
	"name" text PRIMARY KEY,
	"color" text,
	CONSTRAINT "tag_colors_color_hex" CHECK ("color" ~ '^#[0-9a-f]{6}$')
);
