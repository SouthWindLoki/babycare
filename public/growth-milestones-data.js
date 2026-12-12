export const growthMilestones = [
  { id: 'first-smile', title: '第一次对你笑', image: '/assets/growth-milestones/5d857cb2-2784-4fac-9c57-c56669449c9f.png', tint: 'rose' },
  { id: 'steady-head', title: '第一次稳定抬头', image: '/assets/growth-milestones/54f2449f-2308-43be-8475-2230faf06a4f.png', tint: 'rose' },
  { id: 'first-roll', title: '第一次翻身', image: '/assets/growth-milestones/9f1a89a3-dc97-4caf-b6b9-f3bbe4537158.png', tint: 'rose' },
  { id: 'first-crawl', title: '第一次自己往前爬', image: '/assets/growth-milestones/39e1b7d2-929b-4f63-882f-2b5eb00f3dd2.png', tint: 'sage' },
  { id: 'sit-steady', title: '第一次坐稳', image: '/assets/growth-milestones/d57dcda4-09a8-4911-a664-76a5e12a764d.png', tint: 'gold' },
  { id: 'first-tooth', title: '第一颗牙', image: '/assets/growth-milestones/83bc6fe2-3d83-4ca2-bc64-6adc44d3b154.png', tint: 'sage' },
  { id: 'first-solid-food', title: '第一次吃辅食', image: '/assets/growth-milestones/first-solid-food.png', tint: 'gold' },
  { id: 'stand-up', title: '第一次站起来', image: '/assets/growth-milestones/1debd602-b3ef-4858-a149-569f6b448715.png', tint: 'rose' },
  { id: 'first-walk', title: '第一次走路', image: '/assets/growth-milestones/7b5bd180-ae68-44ec-97c1-cb0cc55c383a.png', tint: 'rose' },
  { id: 'first-dad', title: '第一次叫爸爸', image: '/assets/growth-milestones/64494f08-62a3-4f44-a676-0b9741033586.png', tint: 'blue' },
  { id: 'first-mom', title: '第一次叫妈妈', image: '/assets/growth-milestones/30f9ddef-38c4-4d66-8143-e171ddaa3bed.png', tint: 'rose' },
  { id: 'reach-toy', title: '第一次主动伸手抓玩具', image: '/assets/growth-milestones/a5adcae4-4d2a-433a-b290-45be8fde20c9.png', tint: 'rose' },
  { id: 'use-spoon', title: '第一次自己用勺吃饭', image: '/assets/growth-milestones/282cc3f4-6088-488f-92b7-cf45a1bc9109.png', tint: 'gold' },
  { id: 'use-chopsticks', title: '第一次自己用筷子吃饭', image: '/assets/growth-milestones/a59b30c5-b902-4f3b-806b-155f8135879a.png', tint: 'gold' },
  { id: 'jump', title: '第一次双脚跳起来', image: '/assets/growth-milestones/0ca38ac5-99ca-4aab-b24a-7e2aeb136e87.png', tint: 'rose' }
];

export function growthMilestoneById(id) {
  return growthMilestones.find(item => item.id === id) ?? null;
}
