#!/usr/bin/env ruby
# בודק את קבצי התוכן (_data, _config.yml, assets/images) לפני שהם נבנים לאתר.
# מורץ ע"י .github/workflows/check-content.yml ו־update-zmanim.yml. רק ספריית התקן של Ruby.
# התבניות כבר מבריחות כל ערך (escape), כך שזו שכבת הגנה נוספת שמתריעה מוקדם.
require 'yaml'
require 'json'
require 'date'

ROOT = File.expand_path('..', __dir__)
errors = []
err = ->(where, msg) { errors << "#{where}: #{msg}" }

PHONE = /\A0\d{1,2}-?\d{3}-?\d{4}\z/
HM    = /\A([01]?\d|2[0-3]):[0-5]\d\z/
BAD   = [/<\s*[a-z!\/?]/i, /javascript\s*:/i, /vbscript\s*:/i, /data\s*:\s*text/i, /\{\{|\{%/, /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u202e]/]

def walk(v, path, &blk)
  case v
  when Hash then v.each { |k, x| walk(x, "#{path}.#{k}", &blk) }
  when Array then v.each_with_index { |x, i| walk(x, "#{path}[#{i}]", &blk) }
  else blk.call(v, path)
  end
end

def load_yaml(path)
  YAML.safe_load(File.read(path), permitted_classes: [Date], aliases: false)
end

data = {}
Dir[File.join(ROOT, '_data', '*.yml')].sort.each do |f|
  name = File.basename(f, '.yml')
  begin
    data[name] = load_yaml(f)
  rescue => e
    err.call("_data/#{name}.yml", "YAML לא תקין: #{e.message}")
    next
  end
  walk(data[name], name) do |v, p|
    next unless v.is_a?(String)
    BAD.each { |re| err.call(p, "תוכן אסור (#{re.source})") if v =~ re }
    err.call(p, 'ערך ארוך מדי') if v.size > 3000
  end
end

s = data['site'] || {}
url_rules = {
  'youtube' => %r{\Ahttps://(www\.)?(youtube\.com|youtu\.be)/\S+\z},
  'facebook' => %r{\Ahttps://(www\.)?facebook\.com/\S+\z},
  'instagram' => %r{\Ahttps://(www\.)?instagram\.com/\S+\z},
  'whatsapp_group' => %r{\Ahttps://chat\.whatsapp\.com/[A-Za-z0-9]+\z}
}
url_rules.each { |k, re| v = s[k].to_s; err.call("site.#{k}", "קישור לא תקין: #{v}") unless v.empty? || v =~ re }
e = s['email'].to_s
err.call('site.email', 'מייל לא תקין') unless e.empty? || e =~ /\A[^@\s:\/<>"]+@[^@\s:\/<>"]+\.[a-zA-Z]{2,}\z/
%w[rabbi_phone rebbetzin_phone].each { |k| err.call("site.#{k}", 'טלפון לא תקין') unless s[k].to_s.empty? || s[k].to_s =~ PHONE }
Array(s['gabbaim']).each_with_index { |g, i| ph = g['phone'].to_s; err.call("site.gabbaim[#{i}].phone", 'טלפון לא תקין') unless ph.empty? || ph =~ PHONE }
%w[google_site_verification bing_site_verification].each { |k| err.call("site.#{k}", 'קוד לא תקין') unless s[k].to_s =~ /\A[A-Za-z0-9_-]{0,100}\z/ }
%w[none illustration auto menorah3d].tap { |ok| err.call('site.hero_style', 'ערך לא מוכר') unless s['hero_style'].nil? || ok.include?(s['hero_style']) }

img_ok = lambda do |where, v|
  next if v.to_s.empty?
  if v !~ %r{\A/assets/images/[A-Za-z0-9._-]+\.(webp|png|jpe?g)\z}
    err.call(where, "נתיב תמונה לא תקין: #{v}")
  elsif !File.exist?(File.join(ROOT, v))
    err.call(where, "התמונה לא קיימת: #{v}")
  end
end
img_ok.call('site.logo', s['logo'])
Array(data['activities']).each_with_index do |a, i|
  img_ok.call("activities[#{i}].image", a['image'])
  ph = a['phone'].to_s
  err.call("activities[#{i}].phone", 'טלפון לא תקין') unless ph.empty? || ph =~ PHONE
end
Array(data['events']).each_with_index do |ev, i|
  begin
    Date.iso8601(ev['date'].to_s)
  rescue ArgumentError
    err.call("events[#{i}].date", 'תאריך לא תקין')
  end
  %w[start_time end_time].each { |k| t = ev[k].to_s; err.call("events[#{i}].#{k}", 'שעה לא תקינה') unless t.empty? || t =~ HM }
end
l = data['legal'] || {}
%w[privacy_contact_phone accessibility_phone].each { |k| err.call("legal.#{k}", 'טלפון לא תקין') unless l[k].to_s.empty? || l[k].to_s =~ PHONE }

begin
  z = JSON.parse(File.read(File.join(ROOT, '_data', 'zmanim.json')))
  z.fetch('days').each do |d, v|
    err.call("zmanim.days.#{d}", 'תאריך לא תקין') unless d =~ /\A\d{4}-\d{2}-\d{2}\z/
    v.each { |k, t| err.call("zmanim.days.#{d}.#{k}", 'שעה לא תקינה') unless %w[sunset mincha].include?(k) && t =~ HM }
  end
  z.fetch('shabbat').each do |d, v|
    err.call("zmanim.shabbat.#{d}", 'תאריך לא תקין') unless d =~ /\A\d{4}-\d{2}-\d{2}\z/
    v.each { |k, t| err.call("zmanim.shabbat.#{d}.#{k}", 'שעה לא תקינה') unless %w[candles havdalah].include?(k) && t =~ HM }
  end
rescue => ex
  err.call('_data/zmanim.json', "לא תקין: #{ex.message}")
end

cfg = load_yaml(File.join(ROOT, '_config.yml'))
err.call('_config.yml goatcounter', 'רק אותיות לטיניות קטנות, ספרות ומקף') unless cfg['goatcounter'].to_s =~ /\A[a-z0-9-]{0,63}\z/

Dir[File.join(ROOT, 'assets', 'images', '**', '*')].each do |f|
  next if File.directory?(f)
  err.call(f.sub("#{ROOT}/", ''), 'סוג קובץ אסור (רק webp/png/jpg)') unless f =~ /\.(webp|png|jpe?g)\z/i
end

if errors.empty?
  puts 'תוכן תקין'
else
  warn "נמצאו #{errors.size} בעיות:"
  errors.each { |x| warn "  - #{x}" }
  exit 1
end
