// 샘플 글은 브라우저 내장 번역기의 직역 대신, 사람이 다듬은 자연스러운
// 번역을 먼저 보여준다. 실제 사용자 글은 기존 Translator 경로를 쓴다.
const SAMPLE_TRANSLATIONS = {
 "A senior student helped me with the bank, phone shop and ARC office in one afternoon. Having someone who speaks my language made the first week much less stressful.": {
  "ko": "선배 한 분이 오후 한나절 만에 은행, 휴대폰 가게, 외국인등록 사무소까지 같이 다녀줬어요. 제 말을 알아듣는 사람이 옆에 있으니 첫 주가 훨씬 덜 힘들었어요.",
  "ja": "先輩が午後の半日で、銀行・携帯ショップ・外国人登録の窓口まで一緒に回ってくれました。自分の言葉が通じる人がそばにいるだけで、最初の1週間がずっと楽になりました。",
  "zh": "一位学长学姐用一个下午陪我跑了银行、手机店和外国人登记窗口。身边有能听懂我说话的人，第一周真的轻松多了。"
 },
 "A triangle kimbap plus a cup noodle is my late study dinner. Add a boiled egg and it keeps you full until morning.": {
  "ko": "삼각김밥에 컵라면이면 밤늦게 공부할 때 저녁으로 딱이에요. 삶은 달걀까지 얹으면 아침까지 든든해요.",
  "ja": "三角キンパとカップ麺で、夜遅くの勉強のお供にちょうどいい夕食になります。ゆで卵を足せば朝までお腹が持ちます。",
  "zh": "三角饭团配一杯泡面，就是深夜学习时的晚餐。再加个水煮蛋，能撑到早上都不饿。"
 },
 "ARC appointment on HiKorea Bank account Phone number in your name Health insurance Register your address at the local office. Book the ARC slot early, they fill up fast.": {
  "ko": "하이코리아에서 외국인등록 예약하기, 은행 계좌 만들기, 내 이름으로 휴대폰 개통하기, 건강보험 확인하기, 주민센터에서 주소 등록하기. 외국인등록 예약은 금방 차니까 일찍 잡으세요.",
  "ja": "HiKoreaで外国人登録の予約、銀行口座の開設、自分の名義の携帯電話、健康保険の確認、住民センターでの住所登録。外国人登録の予約はすぐ埋まるので、早めに取りましょう。",
  "zh": "在 HiKorea 预约外国人登记、开银行账户、用自己名字办手机号、确认健康保险、去居民中心登记地址。外国人登记预约很快就满，记得早点约。"
 },
 "Bring a photo of the style you want and show it when you arrive. Most salons near universities are used to foreign students and it went smoothly.": {
  "ko": "원하는 스타일 사진을 가져가서 도착하면 보여주세요. 대학 근처 미용실은 외국인 학생에 익숙해서 생각보다 수월했어요.",
  "ja": "なりたいスタイルの写真を持って行って、着いたら見せるのがおすすめです。大学近くの美容室は留学生に慣れているので、思ったよりスムーズでした。",
  "zh": "带上想要的发型照片，到店给理发师看就行。大学附近的理发店对留学生很熟悉，过程比想象中顺利。"
 },
 "Bring your ARC and insurance card. Most clinics accept walk-ins. University hospitals need a referral. You can ask if an English-speaking doctor is available.": {
  "ko": "외국인등록증과 보험증을 챙겨 가세요. 동네 병원은 대부분 예약 없이 가도 되고, 대학병원은 진료 의뢰서가 필요해요. 영어 가능한 의사가 있는지도 물어볼 수 있어요.",
  "ja": "外国人登録証と保険証を持って行きましょう。近くのクリニックは予約なしでも大丈夫なところが多く、大学病院は紹介状が必要です。英語が話せる医師がいるか聞くこともできます。",
  "zh": "带上外国人登记证和保险卡。社区诊所大多可以直接去，大学医院则需要转诊单。也可以问问有没有会说英语的医生。"
 },
 "Check: monthly rent includes utilities or not, contract period, refund policy, distance to campus, and whether address registration is allowed. Always get the total monthly cost in writing.": {
  "ko": "확인할 것: 월세에 공과금이 포함됐는지, 계약 기간, 환불 조건, 학교까지 거리, 주소 등록이 가능한지요. 월 총비용은 꼭 문서로 받아 두세요.",
  "ja": "確認すること：家賃に光熱費が含まれるか、契約期間、返金条件、大学までの距離、住所登録ができるかどうか。毎月の総額は必ず書面でもらっておきましょう。",
  "zh": "要确认：月租是否包含水电费、合同期限、退款条件、离学校多远、能不能登记地址。每月的总费用一定要拿到书面确认。"
 },
 "I am staying three months in a no-deposit studio. Can I use this address for my alien registration card, or do I need a long lease?": {
  "ko": "보증금 없는 원룸에서 석 달 지내고 있어요. 이 주소로 외국인등록을 할 수 있나요, 아니면 장기 계약이 있어야 하나요?",
  "ja": "保証金なしのワンルームに3か月住んでいます。この住所で外国人登録はできますか？それとも長期契約が必要ですか？",
  "zh": "我住在无押金的一居室里，已经三个月了。能用这个地址办外国人登记吗，还是必须有长期合同？"
 },
 "I have a fever and my Korean is not good yet. Can a helper come with me to a clinic near campus on Saturday morning? English or Vietnamese speaker preferred.": {
  "ko": "열이 나는데 한국어가 아직 서툴러요. 토요일 오전에 학교 근처 병원에 같이 가줄 헬퍼가 있을까요? 영어 또는 베트남어 가능하신 분이면 좋겠어요.",
  "ja": "熱があるのですが、韓国語がまだうまく話せません。土曜の午前中に、大学近くのクリニックへ一緒に行ってくれるヘルパーはいませんか？英語かベトナム語が話せる方だと助かります。",
  "zh": "我发烧了，韩语还不太好。周六上午有没有帮手能陪我去学校附近的诊所？会英语或越南语的最好。"
 },
 "I have a spare desk lamp in good condition. Happy to swap it for a folding drying rack if anyone has one they no longer need.": {
  "ko": "상태 좋은 스탠드 조명이 하나 남아요. 안 쓰는 접이식 빨래 건조대가 있으면 바꿔요.",
  "ja": "状態のいいデスクランプが余っています。使っていない折りたたみ洗濯物干しがあれば交換しませんか。",
  "zh": "我有一盏多余的台灯，成色很好。如果你有不用的折叠晾衣架，可以交换。"
 },
 "I have lived in Seoul for several years as a graduate student. I can help new students with ARC appointments, bank accounts, phone plans and housing contracts. English and Korean available.": {
  "ko": "대학원생으로 서울에서 몇 년째 살고 있어요. 외국인등록 예약, 은행 계좌, 휴대폰 요금제, 숙소 계약까지 새로 온 학생들을 도와줄 수 있어요. 영어와 한국어 가능합니다.",
  "ja": "大学院生としてソウルに数年住んでいます。外国人登録の予約、銀行口座、携帯のプラン、住まいの契約まで、新しく来た学生をサポートできます。英語と韓国語が話せます。",
  "zh": "我在首尔读研究生，已经住了好几年。外国人登记预约、银行账户、手机套餐、租房合同，都可以帮刚来的学生。会英语和韩语。"
 },
 "I just arrived on a D-2 visa. What documents do I need for the Alien Registration Card, and how long does it take? I heard I need a housing contract first. Is that true?": {
  "ko": "D-2 비자로 막 도착했어요. 외국인등록증 만들 때 어떤 서류가 필요하고, 얼마나 걸리나요? 숙소 계약서가 먼저 있어야 한다고 들었는데 맞나요?",
  "ja": "D-2ビザで到着したばかりです。外国人登録証にはどんな書類が必要で、どれくらいかかりますか？先に住まいの契約書が必要だと聞きましたが、本当ですか？",
  "zh": "我刚拿 D-2 签证到韩国。办外国人登记证需要哪些材料，要多久？听说要先有租房合同，是真的吗？"
 },
 "I visited two internal medicine clinics near Sinchon that accept foreign patients and explain things in English. Here is what to bring for your first visit.": {
  "ko": "신촌 근처에서 외국인 환자도 받고 영어로 설명해 주는 내과 두 곳에 다녀왔어요. 처음 갈 때 뭘 챙기면 되는지 정리해 둘게요.",
  "ja": "新村の近くで、外国人患者も受け入れて英語で説明してくれる内科を2か所回りました。初めて行くときに持って行くものをまとめておきます。",
  "zh": "我去了新村附近两家内科，都接待外国患者，还能用英语说明。第一次去要带什么，我整理好了。"
 },
 "I will stay one year. Is a prepaid SIM enough, or do I need a monthly plan for bank and delivery apps? What did you choose?": {
  "ko": "1년 머물 예정이에요. 선불 유심이면 충분할까요, 아니면 은행·배달 앱 때문에 월 요금제가 필요할까요? 다들 뭘 선택하셨어요?",
  "ja": "1年間滞在する予定です。プリペイドSIMで十分でしょうか、それとも銀行や配達アプリのために月額プランが必要でしょうか？みなさんはどちらを選びましたか？",
  "zh": "我打算待一年。预付费 SIM 够用吗，还是因为银行和外卖 App 需要办月付套餐？大家都选了哪种？"
 },
 "Leaving in February and my warm winter coat will not fit in my suitcase. Would love to pass it to a new student arriving for spring.": {
  "ko": "2월에 귀국하는데 따뜻한 겨울 코트가 캐리어에 안 들어가요. 봄에 새로 오는 학생에게 물려주고 싶어요.",
  "ja": "2月に帰国するのですが、暖かい冬のコートがスーツケースに入りません。春に新しく来る学生に譲りたいです。",
  "zh": "我2月回国，厚厚的冬大衣塞不进箱子。想转给春天新来的学生。"
 },
 "My ARC appointment is in a few weeks but rent is due soon. Which banks let foreigners open an account with only a passport?": {
  "ko": "외국인등록 예약은 몇 주 뒤인데 월세 낼 날이 곧이에요. 여권만으로 외국인 계좌를 열어주는 은행이 어디인가요?",
  "ja": "外国人登録の予約は数週間先なのに、家賃の支払いが迫っています。パスポートだけで外国人の口座を開いてくれる銀行はどこですか？",
  "zh": "我的外国人登记预约在几周后，但房租马上要交了。哪家银行只凭护照就能给外国人开户？"
 },
 "My building has different bins for food waste, plastic and paper. What goes where, and do I need special bags?": {
  "ko": "건물에 음식물, 플라스틱, 종이 분리수거함이 따로 있어요. 뭐가 어디로 가는지, 전용 봉투도 필요한지 알려주세요.",
  "ja": "建物に生ごみ・プラスチック・紙の分別箱が分かれています。何をどこに入れるのか、専用袋も必要なのか教えてください。",
  "zh": "我们楼里食物垃圾、塑料、纸都有单独的箱子。什么该放哪里，需要专用袋吗？"
 },
 "My first winter bill was much higher than expected. Is floor heating charged differently, and what temperature do people usually keep?": {
  "ko": "첫 겨울 난방비가 예상보다 훨씬 많이 나왔어요. 바닥 난방은 요금이 따로 매겨지나요? 보통 몇 도로 맞춰 두고 사세요?",
  "ja": "初めての冬の暖房費が思ったよりずっと高かったです。床暖房は料金が別にかかるのですか？みなさん普段何度に設定していますか？",
  "zh": "第一个冬天的暖气费比想象中高很多。地暖是单独收费的吗？大家平时一般开到多少度？"
 },
 "Six months in a verified studio near my university: quiet building, fair utility bills, and the host fixed a leaking tap within a day.": {
  "ko": "학교 근처 검증된 원룸에서 6개월 살았어요. 조용한 건물에 공과금도 합리적이었고, 수도꼭지가 샐 때는 호스트가 하루 만에 고쳐줬어요.",
  "ja": "大学近くの認証済みワンルームに6か月住みました。静かな建物で光熱費も良心的、水道が漏れたときはホストが1日で直してくれました。",
  "zh": "我在学校附近已认证的一居室住了六个月。楼里安静，水电费合理，水龙头漏水时房东一天内就修好了。"
 },
 "Small room but no deposit, utilities included, and five minutes from campus. Good for the first semester while you look for a better place.": {
  "ko": "방은 작지만 보증금이 없고 공과금 포함에 학교에서 5분 거리예요. 더 좋은 곳 찾기 전까지 첫 학기 지내기엔 괜찮아요.",
  "ja": "部屋は小さいですが保証金なし・光熱費込みで、大学から5分です。もっといい場所が見つかるまでの最初の学期にはちょうどいいです。",
  "zh": "房间虽小，但没有押金、含水电费，离学校只有五分钟。在找到更好的住处之前，第一个学期住着挺合适。"
 },
 "Stayed three months in a small studio near Hongik University. Clean, quiet at night, and the host replied quickly whenever I had a question.": {
  "ko": "홍익대 근처 작은 원룸에서 석 달 살았어요. 깨끗하고 밤에는 조용했고, 궁금한 게 있을 때마다 호스트가 바로 답해줬어요.",
  "ja": "弘益大学近くの小さなワンルームに3か月住みました。清潔で夜は静か、質問するたびにホストがすぐ返事をくれました。",
  "zh": "我在弘益大学附近的小一居室住了三个月。干净，晚上安静，有问题时房东回复也很快。"
 },
 "The room was tiny but the shared kitchen was clean and the price included utilities. Good for a first semester while you look for a bigger place.": {
  "ko": "방은 좁았지만 공용 주방이 깨끗했고 요금에 공과금이 포함돼 있었어요. 더 큰 곳을 찾기 전까지 첫 학기 지내기 좋아요.",
  "ja": "部屋は狭かったですが共用キッチンは清潔で、料金には光熱費が含まれていました。もっと広い場所が見つかるまでの最初の学期にはおすすめです。",
  "zh": "房间很小，但共用厨房很干净，费用里含水电费。在找到更大的住处之前，第一个学期住很合适。"
 },
 "This is a sample post, not a real listing. Before signing a rent contract in Korea, check the deposit, monthly rent, maintenance fees, and contract period carefully. It also helps to confirm who the owner is and to take photos of the room's condition on move-in day.": {
  "ko": "샘플 글입니다. 실제 매물이 아니에요. 한국에서 임대 계약서에 서명하기 전에 보증금, 월세, 관리비, 계약 기간을 꼼꼼히 확인하세요. 집주인이 누구인지 확인하고, 입주 날 방 상태를 사진으로 남겨 두는 것도 도움이 돼요.",
  "ja": "サンプル投稿です。実際の物件ではありません。韓国で賃貸契約にサインする前に、保証金・家賃・管理費・契約期間をよく確認しましょう。大家が誰かを確認し、入居日に部屋の状態を写真に残しておくのも役立ちます。",
  "zh": "这是示例帖，不是真实房源。在韩国签租房合同前，要仔细确认押金、月租、管理费和合同期限。确认房东是谁，并在入住当天拍下房间状况，也很有帮助。"
 },
 "This is a sample post, not a real listing. For everyday care in Korea, start with a local clinic and bring your residence card and insurance details if you have them. Larger hospitals usually need a referral, while emergency rooms are open around the clock.": {
  "ko": "샘플 글입니다. 실제 매물이 아니에요. 한국에서 평소 진료는 동네 병원부터 가고, 외국인등록증과 보험 정보가 있으면 챙겨 가세요. 큰 병원은 보통 진료 의뢰서가 필요하고, 응급실은 24시간 열려 있어요.",
  "ja": "サンプル投稿です。実際の物件ではありません。韓国で普段の診療は近くのクリニックから行き、外国人登録証と保険の情報があれば持って行きましょう。大きな病院は紹介状が必要なことが多く、救急室は24時間開いています。",
  "zh": "这是示例帖，不是真实房源。在韩国日常看病先去社区诊所，带上外国人登记证和保险信息（如果有）。大医院通常需要转诊单，急诊室24小时开放。"
 },
 "This is a sample post, not a real listing. I bought a transit card but I am not sure how to add money to it. Can I charge it at a convenience store or only at subway stations?": {
  "ko": "샘플 글입니다. 실제 매물이 아니에요. 교통카드를 샀는데 어떻게 충전하는지 모르겠어요. 편의점에서도 충전되나요, 지하철역에서만 되나요?",
  "ja": "サンプル投稿です。実際の物件ではありません。交通カードを買ったのですが、チャージの仕方が分かりません。コンビニでもできますか、それとも地下鉄の駅だけですか？",
  "zh": "这是示例帖，不是真实房源。我买了交通卡，但不知道怎么充值。便利店能充吗，还是只能在地铁站？"
 },
 "This is a sample post, not a real listing. I have just arrived in Korea and would like to open a bank account. What documents do I need to bring, and can I do it before my residence card is ready?": {
  "ko": "샘플 글입니다. 실제 매물이 아니에요. 한국에 막 도착해서 은행 계좌를 만들고 싶어요. 어떤 서류를 가져가야 하고, 외국인등록증이 나오기 전에도 만들 수 있나요?",
  "ja": "サンプル投稿です。実際の物件ではありません。韓国に着いたばかりで、銀行口座を作りたいです。どんな書類を持って行けばいいですか？外国人登録証ができる前でも作れますか？",
  "zh": "这是示例帖，不是真实房源。我刚到韩国，想开个银行账户。需要带哪些材料，外国人登记证还没下来能开吗？"
 },
 "This is a sample post, not a real listing. I have just arrived in Seoul and need a Korean SIM card for my phone. Where is the easiest place to buy one, and what ID should I bring?": {
  "ko": "샘플 글입니다. 실제 매물이 아니에요. 서울에 막 도착해서 휴대폰에 쓸 한국 유심이 필요해요. 어디서 사는 게 가장 쉽고, 신분증은 뭘 가져가야 하나요?",
  "ja": "サンプル投稿です。実際の物件ではありません。ソウルに着いたばかりで、携帯に使う韓国のSIMが必要です。どこで買うのが一番簡単で、身分証は何を持って行けばいいですか？",
  "zh": "这是示例帖，不是真实房源。我刚到首尔，需要一张韩国 SIM 卡。去哪里买最方便，要带什么证件？"
 },
 "This is a sample post, not a real listing. In your first week in Korea, sort out your SIM card, transit card, and residence card appointment. Keeping copies of your passport and housing documents handy makes each step much easier.": {
  "ko": "샘플 글입니다. 실제 매물이 아니에요. 한국 첫 주에는 유심, 교통카드, 외국인등록 예약부터 챙기세요. 여권과 숙소 서류 사본을 손 닿는 곳에 두면 단계마다 훨씬 수월해요.",
  "ja": "サンプル投稿です。実際の物件ではありません。韓国での最初の1週間は、SIM・交通カード・外国人登録の予約から済ませましょう。パスポートと住まいの書類のコピーを手元に置いておくと、どの手続きもずっと楽になります。",
  "zh": "这是示例帖，不是真实房源。在韩国的第一周，先办好 SIM 卡、交通卡和外国人登记预约。把护照和住房文件复印件放在手边，每一步都会顺很多。"
 },
 "This is a sample post. Anyone up for a slow weekend ride and coffee by the river?": {
  "ko": "샘플 글입니다. 주말에 강변 따라 천천히 자전거 타고 커피 한잔할 분 계세요?",
  "ja": "サンプル投稿です。週末に川沿いをゆっくり自転車で走って、コーヒーでもどうですか？",
  "zh": "这是示例帖。周末有人想沿着江边慢慢骑车，再喝杯咖啡吗？"
 },
 "This is a sample post. Example of sharing everyday items with neighbors when you move in or out.": {
  "ko": "샘플 글입니다. 이사 들어오고 나갈 때 이웃과 생활용품을 나누는 예시예요.",
  "ja": "サンプル投稿です。引っ越しのときに近所の人と日用品を分け合う例です。",
  "zh": "这是示例帖。这是搬进搬出时和邻居分享日常用品的例子。"
 },
 "This is a sample post. Happy to share tips on transit cards, SIM cards, and grocery shopping for newcomers.": {
  "ko": "샘플 글입니다. 새로 온 분들에게 교통카드, 유심, 장보기 팁을 나눠드릴게요.",
  "ja": "サンプル投稿です。新しく来た方に、交通カード・SIM・買い物のコツをお伝えします。",
  "zh": "这是示例帖。可以给刚来的人分享交通卡、SIM 卡和买菜的小贴士。"
 },
 "This is a sample post. Looking for a language exchange partner to practice Korean and English once a week at a cafe.": {
  "ko": "샘플 글입니다. 카페에서 일주일에 한 번 한국어와 영어를 연습할 언어 교환 파트너를 찾고 있어요.",
  "ja": "サンプル投稿です。カフェで週に1回、韓国語と英語を練習する言語交換のパートナーを探しています。",
  "zh": "这是示例帖。我在找语言交换伙伴，每周一次在咖啡馆练习韩语和英语。"
 },
 "This is a sample post. On my first evening by the Han River, I watched the sunset at Yeouido Hangang Park with friends, sharing snacks and laughter as the city lights came on.": {
  "ko": "샘플 글입니다. 한강에서 보낸 첫날 저녁, 여의도 한강공원에서 친구들과 간식을 나눠 먹으며 노을을 봤어요. 도시 불빛이 하나둘 켜지는 모습이 참 좋았어요.",
  "ja": "サンプル投稿です。漢江で過ごした最初の夕方、汝矣島漢江公園で友達とお菓子を分け合いながら夕日を見ました。街の明かりがついていく景色がとてもきれいでした。",
  "zh": "这是示例帖。在汉江的第一个傍晚，我和朋友在汝矣岛汉江公园一边分享零食一边看日落，城市的灯光一点点亮起来，特别美。"
 },
 "This is a sample post. Share your favorite neighborhood restaurant and what to order first.": {
  "ko": "샘플 글입니다. 동네에서 제일 좋아하는 식당과 처음 가면 뭘 시켜야 하는지 알려주세요.",
  "ja": "サンプル投稿です。近所で一番好きなお店と、初めて行ったら何を頼むべきか教えてください。",
  "zh": "这是示例帖。分享一下你最喜欢的社区餐厅，还有第一次去该点什么。"
 },
 "This is a sample post. What documents do I need to open a bank account as a new student in Korea?": {
  "ko": "샘플 글입니다. 한국에 새로 온 학생이 은행 계좌를 만들려면 어떤 서류가 필요한가요?",
  "ja": "サンプル投稿です。韓国に新しく来た学生が銀行口座を作るには、どんな書類が必要ですか？",
  "zh": "这是示例帖。刚来韩国的学生开银行账户需要哪些材料？"
 },
 "Woke up to sea air every morning in Gwangalli. A bit far from campus, but the bus was easy and the neighborhood felt safe after dark.": {
  "ko": "광안리에서 매일 아침 바닷바람 맞으며 일어났어요. 학교에서는 조금 멀지만 버스가 편했고, 밤에도 동네가 안전하게 느껴졌어요.",
  "ja": "広安里では毎朝、海の風を感じて目覚めました。大学からは少し遠いですがバスが便利で、夜でも安心できる街でした。",
  "zh": "在广安里，每天早上都在海风里醒来。离学校有点远，但公交很方便，晚上街区也让人觉得安全。"
 },
 "[Sample] Hongdae officetel\nThis is a sample post, not a real listing. A modern officetel in the Hongik University area is available to move in now, with a 10,000,000 KRW deposit and 700,000 KRW monthly rent.": {
  "ko": "[샘플] 홍대 오피스텔\n샘플 글입니다. 실제 매물이 아니에요. 홍익대 근처 깔끔한 오피스텔로 바로 입주할 수 있고, 보증금 1,000만 원에 월세 70만 원이에요.",
  "ja": "[サンプル] 弘大オフィステル\nサンプル投稿です。実際の物件ではありません。弘益大学近くのきれいなオフィステルで、すぐ入居できます。保証金1,000万ウォン、家賃月70万ウォンです。",
  "zh": "[示例] 弘大商住公寓\n这是示例帖，不是真实房源。弘益大学附近干净的商住公寓，可立即入住，押金1000万韩元，月租70万韩元。"
 },
 "[Sample] Looking for a one-room near Sinchon\nThis is a sample post, not a real listing. I am looking for a one-room near Sinchon or Yeonnam from next month, with a deposit of up to 5,000,000 KRW and rent of up to 600,000 KRW per month.": {
  "ko": "[샘플] 신촌 근처 원룸 구해요\n샘플 글입니다. 실제 매물이 아니에요. 다음 달부터 신촌이나 연남 근처 원룸을 찾고 있어요. 보증금은 최대 500만 원, 월세는 최대 60만 원까지 생각하고 있어요.",
  "ja": "[サンプル] 新村近くのワンルームを探しています\nサンプル投稿です。実際の物件ではありません。来月から新村か延南の近くでワンルームを探しています。保証金は最大500万ウォン、家賃は月60万ウォンまで考えています。",
  "zh": "[示例] 想找新村附近的一居室\n这是示例帖，不是真实房源。我想从下个月起在新村或延南附近找一居室，押金最多500万韩元，月租最多60万韩元。"
 },
 "[Sample] Looking for a one-room near Sinchon\nThis is a sample post, not a real request. Hoping for a quiet one-room near Sinchon from next semester.": {
  "ko": "[샘플] 신촌 근처 원룸 구해요\n샘플 글입니다. 실제 요청이 아니에요. 다음 학기부터 신촌 근처 조용한 원룸을 찾고 있어요.",
  "ja": "[サンプル] 新村近くのワンルームを探しています\nサンプル投稿です。実際の依頼ではありません。来学期から新村近くの静かなワンルームを探しています。",
  "zh": "[示例] 想找新村附近的一居室\n这是示例帖，不是真实请求。想从下学期起找新村附近安静的一居室。"
 },
 "[Sample] Looking for a share house in Hongdae\nThis is a sample post, not a real listing. I am looking for a friendly share house in Hongdae and can move in now, with rent of up to 450,000 KRW per month.": {
  "ko": "[샘플] 홍대 셰어하우스 구해요\n샘플 글입니다. 실제 매물이 아니에요. 홍대에서 분위기 좋은 셰어하우스를 찾고 있고 바로 입주할 수 있어요. 월세는 최대 45만 원까지 생각하고 있어요.",
  "ja": "[サンプル] 弘大でシェアハウスを探しています\nサンプル投稿です。実際の物件ではありません。弘大で雰囲気のいいシェアハウスを探していて、すぐ入居できます。家賃は月45万ウォンまで考えています。",
  "zh": "[示例] 想找弘大的合租房\n这是示例帖，不是真实房源。我在找弘大氛围好的合租房，可以立即入住，月租最多45万韩元。"
 },
 "[Sample] Sinchon share house room\nThis is a sample post, not a real listing. A cozy room in a Sinchon share house will be available next month, with a 1,000,000 KRW deposit and 400,000 KRW monthly rent.": {
  "ko": "[샘플] 신촌 셰어하우스 방\n샘플 글입니다. 실제 매물이 아니에요. 신촌 셰어하우스의 아늑한 방이 다음 달에 비어요. 보증금 100만 원에 월세 40만 원이에요.",
  "ja": "[サンプル] 新村シェアハウスの部屋\nサンプル投稿です。実際の物件ではありません。新村のシェアハウスの居心地のいい部屋が来月空きます。保証金100万ウォン、家賃月40万ウォンです。",
  "zh": "[示例] 新村合租房房间\n这是示例帖，不是真实房源。新村合租房里一间温馨的房间下个月空出，押金100万韩元，月租40万韩元。"
 },
 "[Sample] Yeonnam one-room\nThis is a sample post, not a real listing. A bright one-room in Yeonnam-dong is available to move in now, with a 5,000,000 KRW deposit and 550,000 KRW monthly rent.": {
  "ko": "[샘플] 연남 원룸\n샘플 글입니다. 실제 매물이 아니에요. 연남동의 밝은 원룸으로 바로 입주할 수 있고, 보증금 500만 원에 월세 55만 원이에요.",
  "ja": "[サンプル] 延南ワンルーム\nサンプル投稿です。実際の物件ではありません。延南洞の明るいワンルームで、すぐ入居できます。保証金500万ウォン、家賃月55万ウォンです。",
  "zh": "[示例] 延南一居室\n这是示例帖，不是真实房源。延南洞明亮的一居室，可立即入住，押金500万韩元，月租55万韩元。"
 },
 "[Sample] Yeonnam one-room — sample listing\nThis is a sample post, not a real listing. Example of how a room post with photos and a short video looks.": {
  "ko": "[샘플] 연남 원룸 — 샘플 매물\n샘플 글입니다. 실제 매물이 아니에요. 사진과 짧은 영상이 있는 방 글이 어떻게 보이는지 보여주는 예시예요.",
  "ja": "[サンプル] 延南ワンルーム — サンプル物件\nサンプル投稿です。実際の物件ではありません。写真と短い動画のある部屋の投稿がどう見えるかの例です。",
  "zh": "[示例] 延南一居室 — 示例房源\n这是示例帖，不是真实房源。这是带照片和短视频的房源帖示例。"
 }
};
const normalize = text => String(text || '').replace(/\s+/g, ' ').trim();
const SAMPLE_BY_NORMALIZED = new Map(Object.entries(SAMPLE_TRANSLATIONS).map(([k,v])=>[normalize(k),v]));
export function curatedTranslation(text, targetLanguage) {
  return SAMPLE_BY_NORMALIZED.get(normalize(text))?.[targetLanguage] || null;
}
export function hasCuratedTranslation(text, targetLanguage) {
  return Boolean(curatedTranslation(text, targetLanguage));
}

export async function translatePost(text, targetLanguage, browserTranslator = globalThis.Translator, onProgress = () => {}) {
  const curated = curatedTranslation(text, targetLanguage);
  if (curated) return {status:'translated',text:curated};
  if (!browserTranslator) return {status:'unavailable'};
  const sourceLanguage = /[\uac00-\ud7a3]/.test(text) ? 'ko' : 'en';
  if (sourceLanguage === targetLanguage) return {status:'unavailable'};
  const options = {sourceLanguage,targetLanguage};
  let translator;
  try {
    if (await browserTranslator.availability(options) === 'unavailable') return {status:'unavailable'};
    translator = await browserTranslator.create({...options,monitor(monitor) {
      monitor.addEventListener('downloadprogress',event=>onProgress(Math.round(event.loaded*100)));
    }});
    return {status:'translated',text:await translator.translate(text)};
  } catch {
    return {status:'failed'};
  } finally {
    translator?.destroy();
  }
}

export function mountPostTranslation(container, language, t) {
  container.addEventListener('click',async event=>{
    const button = event.target.closest('[data-translate-post]');
    if (!button) return;
    const panel = button.parentElement;
    const output = panel.querySelector('output');
    const source = panel.previousElementSibling.textContent;
    if (output.dataset.translated) {
      output.hidden = !output.hidden;
      button.setAttribute('aria-expanded',String(!output.hidden));
      button.textContent = t(output.hidden ? 'Show translation' : 'Hide translation');
      return;
    }
    button.disabled = true;
    output.hidden = false;
    button.setAttribute('aria-expanded','true');
    output.textContent = t('Preparing translation…');
    try {
      const result = await translatePost(source,language,globalThis.Translator,percent=>{
        output.textContent = t('Downloading translation model…')+' '+percent+'%';
      });
      if (result.status === 'translated' && result.text.trim() !== source.trim()) {
        output.dataset.translated = 'true';
        output.lang = language;
        output.textContent = result.text;
        button.textContent = t('Hide translation');
      } else {
        output.textContent = t({
          translated:'No translated text was returned for this post.',
          unavailable:'Translation is unavailable in this browser.',
          failed:'Translation could not finish. Try again.',
        }[result.status]);
      }
    } finally {
      button.disabled = false;
    }
  });
}
