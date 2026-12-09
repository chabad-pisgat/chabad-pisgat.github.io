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
BAD   = [/<\s*[a-z!\/?]/i, /javascript\s*:/i, /vbscript\s*:/i, /data\s*:\s*text/i, /\{\{|\{%/, /[\u0000-\u0008\u000b-\u001f\u202e]/]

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
  'whatsapp_group' => %r{\Ahttps://(chat\.whatsapp\.com/[A-Za-z0-9]+|(www\.)?whatsapp\.com/channel/[A-Za-z0-9]+)\z},
  'donate_link' => %r{\Ahttps://[^\s"<>]+\z},
  'chametz_link' => %r{\Ahttps://[^\s"<>]+\z}
}
url_rules.each { |k, re| v = s[k].to_s; err.call("site.#{k}", "קישור לא תקין: #{v}") unless v.empty? || v =~ re }
# קישור התרומה: רק לחברות סליקה/תרומה מוכרות (הדומיין עצמו או תת־דומיין שלו).
# הרשימה ב־_config.yml (donate_hosts) – אותה רשימה שהתבנית donate.html אוכפת.
DONATE_HOSTS = Array(load_yaml(File.join(ROOT, '_config.yml'))['donate_hosts']).map { |d| d.to_s.downcase.strip }.reject(&:empty?)
err.call('_config.yml donate_hosts', 'דומיין לא תקין') unless DONATE_HOSTS.all? { |d| d =~ /\A[a-z0-9-]+(\.[a-z0-9-]+)+\z/ }
dv = s['donate_link'].to_s
unless dv.empty?
  host = dv[%r{\Ahttps://([^/?#:@\s]+)(?=[/?#]|\z)}, 1].to_s.downcase
  err.call('site.donate_link', "הדומיין #{host.empty? ? '(לא זוהה)' : host} לא ברשימת הדומיינים המוכרים לתרומה (_config.yml, donate_hosts)") unless DONATE_HOSTS.any? { |d| host == d || host.end_with?(".#{d}") }
end
# פרטי בנק: ספרות בלבד (סניף 3 ספרות, חשבון עד 13 ספרות, מותר מקף)
err.call('site.donate_bank_branch', 'סניף: 3 ספרות') unless s['donate_bank_branch'].to_s.empty? || s['donate_bank_branch'].to_s =~ /\A\d{3}\z/
err.call('site.donate_bank_account', 'מספר חשבון: ספרות בלבד') unless s['donate_bank_account'].to_s.empty? || s['donate_bank_account'].to_s =~ /\A\d[\d-]{2,15}\z/
e = s['email'].to_s
err.call('site.email', 'מייל לא תקין') unless e.empty? || e =~ /\A[^@\s:\/<>"]+@[^@\s:\/<>"]+\.[a-zA-Z]{2,}\z/
%w[rabbi_phone rebbetzin_phone donate_bit].each { |k| err.call("site.#{k}", 'טלפון לא תקין') unless s[k].to_s.empty? || s[k].to_s =~ PHONE }
Array(s['gabbaim']).each_with_index { |g, i| ph = g['phone'].to_s; err.call("site.gabbaim[#{i}].phone", 'טלפון לא תקין') unless ph.empty? || ph =~ PHONE }
%w[google_site_verification bing_site_verification].each { |k| err.call("site.#{k}", 'קוד לא תקין') unless s[k].to_s =~ /\A[A-Za-z0-9_-]{0,100}\z/ }
ks = s['kabbalat_shabbat'].to_s.strip
err.call('site.kabbalat_shabbat', 'כתבו "בצאת הכוכבים" או שעה בצורה 16:20') unless ks.empty? || ks == 'בצאת הכוכבים' || ks =~ HM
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
  err.call("activities[#{i}].icon", 'אייקון לא מוכר') unless a['icon'].to_s.empty? || %w[shofar hand-coins leaf sukkah scroll menorah matzah campfire tablets tree mask-happy wine users-three book-open flame tzedakah-box heart calendar-dots].include?(a['icon'].to_s)
  ln = a['link'].to_s
  err.call("activities[#{i}].link", 'קישור לא תקין (רק https://)') unless ln.empty? || ln =~ %r{\Ahttps://[^\s"<>]+\z}
  ph = a['phone'].to_s
  err.call("activities[#{i}].phone", 'טלפון לא תקין') unless ph.empty? || ph =~ PHONE
end
Array(data['events']).each_with_index do |ev, i|
  rl = ev['register_link'].to_s
  err.call("events[#{i}].register_link", 'קישור לא תקין (רק https://)') unless rl.empty? || rl =~ %r{\Ahttps://[^\s"<>]+\z}
  begin
    Date.iso8601(ev['date'].to_s)
  rescue ArgumentError
    err.call("events[#{i}].date", 'תאריך לא תקין')
  end
  %w[start_time end_time].each { |k| t = ev[k].to_s; err.call("events[#{i}].#{k}", 'שעה לא תקינה') unless t.empty? || t =~ HM }
end
Array(data['services']).each_with_index do |sv, i|
  err.call("services[#{i}].id", 'מזהה לא תקין (a-z, 0-9, -)') unless sv['id'].to_s =~ /\A[a-z0-9-]{1,40}\z/
  err.call("services[#{i}].icon", 'אייקון לא מוכר') unless sv['icon'].to_s.empty? || %w[scroll cooking-pot baby-carriage basket envelope-simple scales baby book-open-text flower-tulip heart house-line flame hand-heart tzedakah-box phone users-three].include?(sv['icon'].to_s)
  Array(sv['buttons']).each_with_index { |b, j| err.call("services[#{i}].buttons[#{j}].to", 'ערך לא מוכר') unless %w[rabbi rebbetzin].include?(b['to'].to_s) }
end
Array(data['classes']).each_with_index do |c, i|
  wd = c['weekday']
  err.call("classes[#{i}].weekday", 'יום בשבוע 0–6') unless wd.nil? || wd.to_s.empty? || (wd.to_s =~ /\A[0-6]\z/)
  st = c['start'].to_s
  err.call("classes[#{i}].start", 'שעה לא תקינה') unless st.empty? || st =~ HM
end
Array(data['special_times']).each_with_index do |x, i|
  begin
    Date.iso8601(x['date'].to_s)
  rescue ArgumentError
    err.call("special_times[#{i}].date", 'תאריך לא תקין')
  end
end
if File.exist?(File.join(ROOT, '_data', 'videos.json'))
  begin
    vj = JSON.parse(File.read(File.join(ROOT, '_data', 'videos.json')))
    Array(vj['items']).each_with_index do |v, i|
      err.call("videos[#{i}].id", 'מזהה וידאו לא תקין') unless v['id'].to_s =~ /\A[A-Za-z0-9_-]{11}\z/
      err.call("videos[#{i}].title", 'כותרת לא תקינה') if v['title'].to_s =~ /[<>\u0000-\u001f]/ || v['title'].to_s.size > 200
    end
  rescue => ex
    err.call('_data/videos.json', "לא תקין: #{ex.message}")
  end
end
l = data['legal'] || {}
%w[privacy_contact_phone accessibility_phone].each { |k| err.call("legal.#{k}", 'טלפון לא תקין') unless l[k].to_s.empty? || l[k].to_s =~ PHONE }

begin
  z = JSON.parse(File.read(File.join(ROOT, '_data', 'zmanim.json')))
  z.fetch('days').each do |d, v|
    err.call("zmanim.days.#{d}", 'תאריך לא תקין') unless d =~ /\A\d{4}-\d{2}-\d{2}\z/
    v.each do |k, t|
      ok = if %w[sunset mincha].include?(k) then t =~ HM
           elsif k == 'add' then t.is_a?(Array) && t.all? { |x| x.to_s =~ /\A[a-z0-9_]{2,40}\z/ }
           elsif k == 'omer' then t.is_a?(Integer) && t.between?(1, 49)
           elsif k == 'z' then t.is_a?(Hash) && t.keys.sort == %w[alot chatzot gedola netz plag shema tfila tzeit] && t.values.all? { |x| x.to_s =~ HM }
           else %w[hebrew candles_tonight].include?(k) && t =~ /\A[\u0590-\u05FF0-9 '"״׳:()\-–,.]{1,60}\z/
           end
      err.call("zmanim.days.#{d}.#{k}", 'ערך לא תקין') unless ok
    end
  end
  heb = /\A[\u0590-\u05FF0-9 '"״׳:()\-–,.]{1,60}\z/
  z.fetch('shabbat').each do |d, v|
    err.call("zmanim.shabbat.#{d}", 'תאריך לא תקין') unless d =~ /\A\d{4}-\d{2}-\d{2}\z/
    v.each do |k, t|
      ok = %w[candles havdalah tzeit].include?(k) ? t =~ HM : (k == 'parasha' && t =~ heb)
      err.call("zmanim.shabbat.#{d}.#{k}", 'ערך לא תקין') unless ok
    end
  end
  Array(z['holidays']).each_with_index do |h, i|
    err.call("zmanim.holidays[#{i}]", 'ערך לא תקין') unless h['key'].to_s =~ /\A[a-z-]{1,30}\z/ && h['name'].to_s =~ heb && h['start'].to_s =~ /\A\d{4}-\d{2}-\d{2}\z/ && h['end'].to_s =~ /\A\d{4}-\d{2}-\d{2}\z/
  end
rescue => ex
  err.call('_data/zmanim.json', "לא תקין: #{ex.message}")
end

# תוספות לימים מיוחדים (_data/special_days.yml): מבנה, מפתחות ייחודיים, וכל מפתח שהסקריפט משבץ קיים בטבלה
sd = data['special_days']
sd_keys = []
if sd.is_a?(Array)
  sd.each_with_index do |r, i|
    w = "special_days[#{i}]"
    unless r.is_a?(Hash) && r['key'].to_s =~ /\A[a-z0-9_]{2,40}\z/
      err.call(w, 'חסר key תקין (אותיות לטיניות קטנות, ספרות וקו תחתון)')
      next
    end
    err.call(w, "המפתח #{r['key']} מופיע פעמיים") if sd_keys.include?(r['key'])
    sd_keys << r['key']
    %w[title text].each { |k| err.call("#{w}.#{k}", 'חסר טקסט') if r[k].to_s.strip.empty? }
    err.call("#{w}.title", 'כותרת ארוכה מדי (עד 60 תווים)') if r['title'].to_s.size > 60
    err.call("#{w}.text", 'טקסט ארוך מדי (עד 300 תווים)') if r['text'].to_s.size > 300
    err.call("#{w}.approved", 'approved חייב להיות true או false') unless [true, false].include?(r['approved'])
    err.call("#{w}.text", '{omer} מותר רק בשורת omer') if r['text'].to_s.include?('{') && !(r['key'] == 'omer' && r['text'].to_s.gsub('{omer}', '') !~ /[{}]/)
  end
elsif !sd.nil?
  err.call('_data/special_days.yml', 'צריך להיות רשימה')
end
begin
  zj = JSON.parse(File.read(File.join(ROOT, '_data', 'zmanim.json')))
  zj.fetch('days').each do |d, v|
    Array(v['add']).each { |k| err.call("zmanim.days.#{d}.add", "המפתח #{k} חסר ב־_data/special_days.yml") unless sd_keys.include?(k) }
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
